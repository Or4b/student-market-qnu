const ExchangeRequest = require('../models/ExchangeRequest');
const Product = require('../models/Product');
const { EXCHANGE_STATUS, PRODUCT_STATUS, TRANSACTION_TYPES } = require('../config/constants');
const { AppError } = require('../middleware/errorMiddleware');
const { recalculateSellerReputation } = require('./reputationService');

/**
 * Tạo đề nghị trao đổi sản phẩm mới.
 */
const createExchangeRequest = async (senderId, { targetProductId, offeredProductId, message = '' }) => {
  if (!targetProductId || !offeredProductId) {
    throw new AppError('Vui lòng chọn sản phẩm muốn đổi và sản phẩm của bạn để trao đổi', 400);
  }
  if (targetProductId === offeredProductId) {
    throw new AppError('Không thể trao đổi cùng một sản phẩm', 400);
  }

  const [targetProduct, offeredProduct] = await Promise.all([
    Product.findById(targetProductId),
    Product.findById(offeredProductId)
  ]);

  if (!targetProduct) throw new AppError('Sản phẩm mục tiêu không tồn tại', 404);
  if (!offeredProduct) throw new AppError('Sản phẩm bạn đề nghị đổi không tồn tại', 404);

  if (targetProduct.sellerId.toString() === senderId.toString()) {
    throw new AppError('Bạn không thể gửi đề nghị trao đổi cho sản phẩm của chính mình', 400);
  }
  if (offeredProduct.sellerId.toString() !== senderId.toString()) {
    throw new AppError('Bạn chỉ được chọn sản phẩm thuộc sở hữu của mình để trao đổi', 403);
  }

  if (targetProduct.transactionType === TRANSACTION_TYPES.SELL_ONLY) {
    throw new AppError('Sản phẩm này chỉ bán, không hỗ trợ trao đổi', 400);
  }
  if (targetProduct.status !== PRODUCT_STATUS.AVAILABLE) {
    throw new AppError('Sản phẩm mục tiêu hiện không còn khả dụng để trao đổi', 409);
  }
  if (offeredProduct.status !== PRODUCT_STATUS.AVAILABLE) {
    throw new AppError('Sản phẩm bạn chọn hiện đang trong giao dịch khác hoặc không khả dụng', 409);
  }

  const existingPending = await ExchangeRequest.findOne({
    senderId,
    targetProductId,
    offeredProductId,
    status: EXCHANGE_STATUS.PENDING
  });
  if (existingPending) {
    throw new AppError('Bạn đã gửi đề nghị trao đổi tương tự và đang chờ phản hồi', 409);
  }

  return ExchangeRequest.create({
    senderId,
    receiverId: targetProduct.sellerId,
    targetProductId,
    offeredProductId,
    message: message.trim()
  });
};

/**
 * Xử lý chuyển trạng thái đề nghị trao đổi (Accept, Reject, Cancel, Complete).
 */
const updateExchangeStatus = async (exchangeId, userId, nextStatus) => {
  const request = await ExchangeRequest.findById(exchangeId);
  if (!request) {
    throw new AppError('Không tìm thấy đề nghị trao đổi', 404);
  }

  const isSender = request.senderId.toString() === userId.toString();
  const isReceiver = request.receiverId.toString() === userId.toString();

  if (!isSender && !isReceiver) {
    throw new AppError('Bạn không có quyền thao tác trên đề nghị trao đổi này', 403);
  }

  if (nextStatus === EXCHANGE_STATUS.ACCEPTED) {
    if (!isReceiver) throw new AppError('Chỉ người nhận đề nghị mới có quyền chấp nhận', 403);
    if (request.status !== EXCHANGE_STATUS.PENDING) {
      throw new AppError('Chỉ có thể chấp nhận đề nghị đang ở trạng thái chờ', 400);
    }

    // Khóa nguyên tử cả 2 sản phẩm để tránh trao đổi trùng lặp
    const targetLocked = await Product.findOneAndUpdate(
      { _id: request.targetProductId, status: PRODUCT_STATUS.AVAILABLE },
      { status: PRODUCT_STATUS.IN_TRANSACTION },
      { new: true }
    );
    if (!targetLocked) {
      throw new AppError('Sản phẩm mục tiêu không còn khả dụng', 409);
    }

    const offeredLocked = await Product.findOneAndUpdate(
      { _id: request.offeredProductId, status: PRODUCT_STATUS.AVAILABLE },
      { status: PRODUCT_STATUS.IN_TRANSACTION },
      { new: true }
    );
    if (!offeredLocked) {
      await Product.findByIdAndUpdate(request.targetProductId, { status: PRODUCT_STATUS.AVAILABLE });
      throw new AppError('Sản phẩm đề nghị đổi không còn khả dụng', 409);
    }

    request.status = EXCHANGE_STATUS.ACCEPTED;
    await request.save();

    // Tự động từ chối các đề nghị pending khác liên quan tới 2 sản phẩm vừa chốt
    await ExchangeRequest.updateMany(
      {
        _id: { $ne: request._id },
        status: EXCHANGE_STATUS.PENDING,
        $or: [
          { targetProductId: { $in: [request.targetProductId, request.offeredProductId] } },
          { offeredProductId: { $in: [request.targetProductId, request.offeredProductId] } }
        ]
      },
      { status: EXCHANGE_STATUS.REJECTED }
    );

    return request;
  }

  if (nextStatus === EXCHANGE_STATUS.REJECTED) {
    if (!isReceiver) throw new AppError('Chỉ người nhận mới có quyền từ chối đề nghị', 403);
    if (request.status !== EXCHANGE_STATUS.PENDING) {
      throw new AppError('Chỉ có thể từ chối đề nghị đang chờ', 400);
    }
    request.status = EXCHANGE_STATUS.REJECTED;
    await request.save();
    return request;
  }

  if (nextStatus === EXCHANGE_STATUS.CANCELLED) {
    if (request.status === EXCHANGE_STATUS.PENDING) {
      if (!isSender) throw new AppError('Chỉ người gửi mới có quyền hủy đề nghị đang chờ', 403);
      request.status = EXCHANGE_STATUS.CANCELLED;
      await request.save();
      return request;
    }

    // Cho phép 1 trong 2 bên hủy khi đã chấp nhận (vd: không gặp được nhau) -> tự động mở khóa cả 2 sản phẩm về available
    if (request.status === EXCHANGE_STATUS.ACCEPTED) {
      request.status = EXCHANGE_STATUS.CANCELLED;
      await request.save();
      await Product.updateMany(
        {
          _id: { $in: [request.targetProductId, request.offeredProductId] },
          status: PRODUCT_STATUS.IN_TRANSACTION
        },
        { status: PRODUCT_STATUS.AVAILABLE }
      );
      return request;
    }

    throw new AppError('Không thể hủy đề nghị trao đổi ở trạng thái hiện tại', 400);
  }

  if (nextStatus === EXCHANGE_STATUS.COMPLETED) {
    if (request.status !== EXCHANGE_STATUS.ACCEPTED) {
      throw new AppError('Chỉ có thể hoàn thành giao dịch trao đổi đã được chấp nhận', 400);
    }
    request.status = EXCHANGE_STATUS.COMPLETED;
    await request.save();

    await Product.updateMany(
      { _id: { $in: [request.targetProductId, request.offeredProductId] } },
      { status: PRODUCT_STATUS.EXCHANGED }
    );

    await Promise.all([
      recalculateSellerReputation(request.senderId),
      recalculateSellerReputation(request.receiverId)
    ]);
    return request;
  }

  throw new AppError('Trạng thái trao đổi không hợp lệ', 400);
};

module.exports = {
  createExchangeRequest,
  updateExchangeStatus
};
