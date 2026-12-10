/**
 * Script huấn luyện và đánh giá định lượng 3 mô hình AI/ML thuần Node.js (Train/Test 80/20 phân tầng)
 * Xuất ra:
 *  - backend/ai/dataset.json (400 mẫu sản phẩm tiếng Việt)
 *  - backend/ai/model.json (mô hình đã huấn luyện phục vụ Production API)
 *  - backend/ai/evaluation_report.json (chỉ số Accuracy, F1, MAE, RMSE, R², Precision@4)
 */

const fs = require('fs');
const path = require('path');
const { generateDataset } = require('./generateDataset');
const { trainModel, predictCategory, predictPrice, recommendSimilarProducts } = require('./mlEngine');

function createRng(seed = 42) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stratifiedSplit(dataset, testRatio = 0.2) {
  const rng = createRng(2026);
  const byCat = {};
  for (const item of dataset) {
    if (!byCat[item.category]) byCat[item.category] = [];
    byCat[item.category].push(item);
  }

  const train = [];
  const test = [];

  for (const cat of Object.keys(byCat).sort()) {
    const items = [...byCat[cat]];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    const testCount = Math.max(1, Math.round(items.length * testRatio));
    test.push(...items.slice(0, testCount));
    train.push(...items.slice(testCount));
  }

  return { train, test };
}

const UNSEEN_BENCHMARK = [
  { title: 'Giáo trình Nhập môn Lập trình C++ bản mới', description: 'Sách học kỳ 1 ngành CNTT, có ghi chú bài tập thực hành.', category: 'Giáo trình và sách tham khảo', condition: 'used', price: 45000 },
  { title: 'Sách Kinh tế chính trị Mác Lênin QNU', description: 'Bọc bìa cẩn thận, còn rất mới, không gạch bút bi.', category: 'Giáo trình và sách tham khảo', condition: 'like_new', price: 35000 },
  { title: 'Tài liệu ôn thi môn Phân tích thiết kế hệ thống', description: 'In đóng gáy xoắn, kèm đề thi các năm trước.', category: 'Giáo trình và sách tham khảo', condition: 'used', price: 40000 },
  { title: 'Sách luyện thi TOEIC 4 kỹ năng Economy', description: 'Có file audio nghe tiếng Anh đầy đủ, sách sạch đẹp.', category: 'Sách ngoại ngữ', condition: 'like_new', price: 90000 },
  { title: 'Giáo trình tiếng Trung Boya sơ cấp 1', description: 'Sách học ngoại ngữ có phần luyện viết chữ Hán.', category: 'Sách ngoại ngữ', condition: 'used', price: 65000 },
  { title: 'Từ điển tiếng Nhật bỏ túi cho người mới học', description: 'Nhỏ gọn mang đi học, giấy không bị ố vàng.', category: 'Sách ngoại ngữ', condition: 'like_new', price: 55000 },
  { title: 'Bàn học gấp chân sắt mặt gỗ phòng trọ', description: 'Gọn nhẹ, ngồi trên giường học bài rất tiện.', category: 'Bàn ghế, giường và kệ', condition: 'used', price: 85000 },
  { title: 'Kệ gỗ 3 tầng để sách vở và đồ cá nhân', description: 'Tự lắp ghép dễ dàng khi chuyển phòng trọ.', category: 'Bàn ghế, giường và kệ', condition: 'like_new', price: 150000 },
  { title: 'Ghế ngồi học bài lưng tựa êm ái', description: 'Chân chắc chắn, ngồi lâu không đau lưng.', category: 'Bàn ghế, giường và kệ', condition: 'used', price: 180000 },
  { title: 'Quạt điện mini để bàn học chạy cực êm', description: 'Cắm điện trực tiếp, 2 tốc độ gió mát cho phòng trọ.', category: 'Quạt, đèn và thiết bị điện', condition: 'like_new', price: 120000 },
  { title: 'Đèn học LED bảo vệ mắt ánh sáng vàng', description: 'Dùng học khuya không chói mắt bạn cùng phòng.', category: 'Quạt, đèn và thiết bị điện', condition: 'used', price: 70000 },
  { title: 'Ổ cắm điện 6 lỗ có dây dài 3 mét', description: 'Chịu tải tốt cho máy tính và quạt điện.', category: 'Quạt, đèn và thiết bị điện', condition: 'new', price: 85000 },
  { title: 'Nồi cơm điện Sharp 1 lít cho sinh viên', description: 'Nấu cơm nhanh, chống dính tốt, phù hợp ở 1 người.', category: 'Đồ dùng nhà bếp', condition: 'used', price: 210000 },
  { title: 'Bình đun siêu tốc inox 1.5L đun nước pha mì', description: 'Đun sôi nhanh, tự ngắt an toàn.', category: 'Đồ dùng nhà bếp', condition: 'like_new', price: 100000 },
  { title: 'Chảo chống dính chiên xào cho bếp từ mini', description: 'Ít dùng nên lòng chảo còn mới nguyên.', category: 'Đồ dùng nhà bếp', condition: 'like_new', price: 110000 },
  { title: 'Balo đi học đựng vừa laptop 15 inch', description: 'Vải dày chống nước nhẹ, quai đeo êm vai.', category: 'Balo và túi xách', condition: 'like_new', price: 170000 },
  { title: 'Túi tote vải canvas đi học thêm gọn nhẹ', description: 'Đựng vừa giáo trình A4 và bình nước.', category: 'Balo và túi xách', condition: 'new', price: 65000 },
  { title: 'Túi chống sốc MacBook 13 inch màu xám', description: 'Lót nhung mềm bên trong chống trầy máy.', category: 'Balo và túi xách', condition: 'like_new', price: 95000 },
  { title: 'Máy tính bỏ túi Casio FX 580VN X thi đại học', description: 'Bấm nhạy, còn nguyên tem chống giả chính hãng.', category: 'Đồ dùng học tập', condition: 'like_new', price: 410000 },
  { title: 'Lốc 10 cuốn tập vở kẻ ngang Campus B5', description: 'Mua dư đầu năm học nên pass lại giá mềm.', category: 'Đồ dùng học tập', condition: 'new', price: 75000 },
  { title: 'Bút highlight và sổ tay ghi chú học bài', description: 'Combo văn phòng phẩm mới tinh chưa dùng.', category: 'Đồ dùng học tập', condition: 'new', price: 50000 },
  { title: 'Chuột bluetooth không dây êm tay cho laptop', description: 'Kết nối mượt, dùng học ở thư viện không phát tiếng.', category: 'Thiết bị điện tử', condition: 'like_new', price: 220000 },
  { title: 'Tai nghe Bluetooth chụp tai nghe nhạc học online', description: 'Âm thanh rõ, pin trâu dùng cả tuần.', category: 'Thiết bị điện tử', condition: 'used', price: 390000 },
  { title: 'Bàn phím cơ không dây gõ code mượt', description: 'Switch bấm nhẹ, kết nối USB và Bluetooth.', category: 'Thiết bị điện tử', condition: 'like_new', price: 380000 },
  { title: 'Bình nước giữ nhiệt inox 500ml mang đi học', description: 'Giữ lạnh cả ngày, không bị đổ mồ hôi bên ngoài.', category: 'Đồ dùng sinh hoạt cá nhân', condition: 'like_new', price: 150000 },
  { title: 'Gương đứng soi toàn thân để góc phòng trọ', description: 'Kính sáng rõ, khung gỗ nhẹ dễ di chuyển.', category: 'Đồ dùng sinh hoạt cá nhân', condition: 'used', price: 145000 },
  { title: 'Móc phơi đồ inox và giỏ đựng quần áo', description: 'Combo 15 móc dày chắc chắn cho sinh viên ở trọ.', category: 'Đồ dùng sinh hoạt cá nhân', condition: 'used', price: 65000 },
  { title: 'Đàn guitar gỗ tập chơi cho sinh viên', description: 'Âm thanh vang, tặng kèm bao vải đựng đàn.', category: 'Các sản phẩm khác', condition: 'used', price: 550000 },
  { title: 'Vợt cầu lông tập thể dục kèm bao vợt', description: 'Khung nhẹ dễ đánh, lưới còn căng tốt.', category: 'Các sản phẩm khác', condition: 'like_new', price: 340000 },
  { title: 'Mũ bảo hiểm 3/4 có kính đi xe máy', description: 'Đội êm đầu, kính trong không bị trầy.', category: 'Các sản phẩm khác', condition: 'like_new', price: 240000 }
];

function runTrainAndEvaluate() {
  const datasetPath = path.join(__dirname, 'dataset.json');
  const dataset = generateDataset(40);
  fs.writeFileSync(datasetPath, JSON.stringify(dataset, null, 2), 'utf8');

  const { train, test } = stratifiedSplit(dataset, 0.2);
  const evalModel = trainModel(train);
  const categories = evalModel.categories;
  const catIndex = {};
  categories.forEach((c, idx) => (catIndex[c] = idx));

  // 1. Đánh giá phân loại danh mục (Classification)
  const nCats = categories.length;
  const confusionMatrix = Array.from({ length: nCats }, () => Array(nCats).fill(0));
  let correctTop1 = 0;
  let correctTop3 = 0;

  for (const sample of test) {
    const res = predictCategory(evalModel, sample.title, sample.description);
    confusionMatrix[catIndex[sample.category]][catIndex[res.predictedCategory]] += 1;
    if (res.predictedCategory === sample.category) correctTop1++;
    if (res.topPredictions.some((p) => p.category === sample.category)) correctTop3++;
  }

  const perCategoryMetrics = categories.map((cat, i) => {
    const tp = confusionMatrix[i][i];
    const fp = confusionMatrix.reduce((sum, row, r) => sum + (r !== i ? row[i] : 0), 0);
    const fn = confusionMatrix[i].reduce((sum, val, c) => sum + (c !== i ? val : 0), 0);
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return {
      category: cat,
      support: tp + fn,
      precision: Number((precision * 100).toFixed(2)),
      recall: Number((recall * 100).toFixed(2)),
      f1: Number((f1 * 100).toFixed(2))
    };
  });

  const accuracy = Number(((correctTop1 / test.length) * 100).toFixed(2));
  const top3Accuracy = Number(((correctTop3 / test.length) * 100).toFixed(2));
  const macroPrecision = Number((perCategoryMetrics.reduce((s, m) => s + m.precision, 0) / nCats).toFixed(2));
  const macroRecall = Number((perCategoryMetrics.reduce((s, m) => s + m.recall, 0) / nCats).toFixed(2));
  const macroF1 = Number((perCategoryMetrics.reduce((s, m) => s + m.f1, 0) / nCats).toFixed(2));

  // 2. Đánh giá dự báo giá bán (Weighted TF-IDF KNN)
  let sumAbsErr = 0;
  let sumSqErr = 0;
  let sumApe = 0;
  let withinRangeCount = 0;
  const actualPrices = [];
  const priceSamples = [];

  for (const sample of test) {
    const pred = predictPrice(evalModel, {
      title: sample.title,
      description: sample.description,
      category: sample.category,
      condition: sample.condition
    });
    const err = pred.suggestedPrice - sample.price;
    sumAbsErr += Math.abs(err);
    sumSqErr += err * err;
    sumApe += Math.abs(err) / sample.price;
    if (sample.price >= pred.minPrice && sample.price <= pred.maxPrice) withinRangeCount++;
    actualPrices.push(sample.price);
    priceSamples.push({
      title: sample.title,
      category: sample.category,
      condition: sample.condition,
      actual: sample.price,
      predicted: pred.suggestedPrice,
      minPrice: pred.minPrice,
      maxPrice: pred.maxPrice
    });
  }

  const meanActual = actualPrices.reduce((a, b) => a + b, 0) / actualPrices.length;
  const ssTot = actualPrices.reduce((s, y) => s + Math.pow(y - meanActual, 2), 0);
  const mae = Math.round(sumAbsErr / test.length);
  const rmse = Math.round(Math.sqrt(sumSqErr / test.length));
  const mape = Number(((sumApe / test.length) * 100).toFixed(2));
  const r2 = Number((1 - sumSqErr / ssTot).toFixed(4));
  const rangeHitRate = Number(((withinRangeCount / test.length) * 100).toFixed(2));

  // 3. Đánh giá hệ thống gợi ý sản phẩm (Precision@4)
  let totalRelevantAt4 = 0;
  let avgTop4Sim = 0;
  for (const sample of test) {
    const recs = recommendSimilarProducts(sample, test, 4);
    const relevant = recs.filter((r) => r.product.category === sample.category).length;
    totalRelevantAt4 += relevant / 4;
    avgTop4Sim += recs.reduce((s, r) => s + r.similarityPercent, 0) / Math.max(1, recs.length);
  }
  const precisionAt4 = Number(((totalRelevantAt4 / test.length) * 100).toFixed(2));
  const meanSimilarityPercent = Number((avgTop4Sim / test.length).toFixed(1));

  // 4. Đánh giá độc lập trên 30 tin đăng hoàn toàn mới (Unseen Benchmark)
  const unseenConfusion = Array.from({ length: nCats }, () => Array(nCats).fill(0));
  let unseenTop1 = 0;
  let unseenTop3 = 0;
  let unseenAbsErr = 0;
  let unseenApe = 0;
  const unseenDetails = [];

  for (const sample of UNSEEN_BENCHMARK) {
    const cls = predictCategory(evalModel, sample.title, sample.description);
    const pr = predictPrice(evalModel, {
      title: sample.title,
      description: sample.description,
      category: cls.predictedCategory,
      condition: sample.condition
    });
    unseenConfusion[catIndex[sample.category]][catIndex[cls.predictedCategory]] += 1;
    if (cls.predictedCategory === sample.category) unseenTop1++;
    if (cls.topPredictions.some((p) => p.category === sample.category)) unseenTop3++;
    unseenAbsErr += Math.abs(pr.suggestedPrice - sample.price);
    unseenApe += Math.abs(pr.suggestedPrice - sample.price) / sample.price;
    unseenDetails.push({
      title: sample.title,
      actualCategory: sample.category,
      predictedCategory: cls.predictedCategory,
      confidence: cls.confidence,
      correct: cls.predictedCategory === sample.category,
      actualPrice: sample.price,
      predictedPrice: pr.suggestedPrice,
      minPrice: pr.minPrice,
      maxPrice: pr.maxPrice
    });
  }

  const unseenAccuracy = Number(((unseenTop1 / UNSEEN_BENCHMARK.length) * 100).toFixed(2));
  const unseenTop3Accuracy = Number(((unseenTop3 / UNSEEN_BENCHMARK.length) * 100).toFixed(2));
  const unseenMae = Math.round(unseenAbsErr / UNSEEN_BENCHMARK.length);
  const unseenMape = Number(((unseenApe / UNSEEN_BENCHMARK.length) * 100).toFixed(2));

  // 5. Huấn luyện mô hình cuối cùng trên toàn bộ 400 mẫu
  const fullModel = trainModel(dataset);
  const modelPath = path.join(__dirname, 'model.json');
  fs.writeFileSync(modelPath, JSON.stringify(fullModel), 'utf8');

  const report = {
    evaluatedAt: new Date().toISOString(),
    dataset: {
      totalSamples: dataset.length,
      trainSamples: train.length,
      testSamples: test.length,
      unseenBenchmarkSamples: UNSEEN_BENCHMARK.length,
      categoriesCount: nCats,
      vocabularySize: evalModel.vocabSize
    },
    classification: {
      algorithm: 'TF-IDF (Unigram + Bigram) + Multinomial Naive Bayes (Laplace α=0.5)',
      accuracy,
      top3Accuracy,
      macroPrecision,
      macroRecall,
      macroF1,
      unseenAccuracy,
      unseenTop3Accuracy,
      categories,
      confusionMatrix,
      unseenConfusionMatrix: unseenConfusion,
      perCategoryMetrics
    },
    pricePrediction: {
      algorithm: 'Weighted TF-IDF K-Nearest Neighbors (K=7) + Condition-Normalized Log-Price',
      maeVND: mae,
      rmseVND: rmse,
      mapePercent: mape,
      r2Score: r2,
      rangeHitRatePercent: rangeHitRate,
      unseenMaeVND: unseenMae,
      unseenMapePercent: unseenMape,
      samplePredictions: priceSamples.slice(0, 20),
      unseenDetails
    },
    recommendation: {
      algorithm: 'Hybrid Content-Based Filtering (45% Category + 40% TF-IDF Cosine + 10% Price + 5% Condition)',
      precisionAt4Percent: precisionAt4,
      meanTop4SimilarityPercent: meanSimilarityPercent
    }
  };

  const reportPath = path.join(__dirname, 'evaluation_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');

  console.log('=== KẾT QUẢ HUẤN LUYỆN & ĐÁNH GIÁ 3 MÔ HÌNH AI (NODE.JS) ===');
  console.log(`Dataset: ${dataset.length} mẫu (Train: ${train.length} | Test: ${test.length} | Unseen: ${UNSEEN_BENCHMARK.length} | Vocab: ${evalModel.vocabSize})`);
  console.log(`1. Phân loại danh mục (Naive Bayes): Test Acc = ${accuracy}% | Unseen Acc = ${unseenAccuracy}% (Top-3: ${unseenTop3Accuracy}%) | Macro F1 = ${macroF1}%`);
  console.log(`2. Dự báo giá bán (Weighted KNN):    Test MAE = ${mae.toLocaleString('vi-VN')}đ (R² = ${r2}, MAPE = ${mape}%) | Unseen MAE = ${unseenMae.toLocaleString('vi-VN')}đ`);
  console.log(`3. Gợi ý sản phẩm (Content-Based):   Precision@4 = ${precisionAt4}% | Độ tương đồng TB Top-4 = ${meanSimilarityPercent}%`);
  return report;
}

if (require.main === module) {
  runTrainAndEvaluate();
}

module.exports = { runTrainAndEvaluate };
