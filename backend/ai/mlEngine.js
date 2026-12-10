/**
 * Student Market AI/ML Engine (Thuần Node.js, không phụ thuộc thư viện ngoại lai)
 * Gồm 3 mô hình Học máy (Machine Learning) & Xử lý ngôn ngữ tự nhiên (NLP):
 *   1. Phân loại danh mục tự động: TF-IDF + Multinomial Naive Bayes (Laplace Smoothing)
 *   2. Dự báo khoảng giá bán đề xuất: Weighted TF-IDF K-Nearest Neighbors (K=7) + Hệ số tình trạng
 *   3. Hệ thống gợi ý sản phẩm (Content-Based Recommendation): Hybrid TF-IDF Cosine Similarity
 */

const fs = require('fs');
const path = require('path');
const { tokenize } = require('./textProcessor');

const CONDITION_FACTOR = {
  new: 1.0,
  like_new: 0.84,
  used: 0.64,
  worn: 0.44
};

const CONDITION_ORDER = {
  new: 3,
  like_new: 2,
  used: 1,
  worn: 0
};

// Nhóm danh mục liên quan nhau (ví dụ xem Giáo trình -> ưu tiên Giáo trình khác, rồi tới Sách ngoại ngữ & Đồ dùng học tập)
const RELATED_CATEGORY_GROUPS = [
  ['Giáo trình và sách tham khảo', 'Sách ngoại ngữ', 'Đồ dùng học tập'],
  ['Bàn ghế, giường và kệ', 'Quạt, đèn và thiết bị điện', 'Đồ dùng sinh hoạt cá nhân'],
  ['Thiết bị điện tử', 'Balo và túi xách', 'Đồ dùng học tập'],
  ['Đồ dùng nhà bếp', 'Đồ dùng sinh hoạt cá nhân', 'Quạt, đèn và thiết bị điện']
];

/**
 * Tính vector TF-IDF dạng sparse object { term: weight } và chuẩn L2
 */
function buildTfIdfVector(tokens, idfMap) {
  const tf = {};
  for (const t of tokens) {
    tf[t] = (tf[t] || 0) + 1;
  }

  const vec = {};
  let normSq = 0;
  for (const [term, count] of Object.entries(tf)) {
    const idf = idfMap[term];
    if (idf === undefined) continue;
    const weight = (1 + Math.log(count)) * idf;
    vec[term] = weight;
    normSq += weight * weight;
  }

  return { vec, norm: Math.sqrt(normSq) };
}

function cosineSimilarity(a, b) {
  if (!a.norm || !b.norm) return 0;
  let dot = 0;
  const [smaller, larger] =
    Object.keys(a.vec).length <= Object.keys(b.vec).length ? [a.vec, b.vec] : [b.vec, a.vec];
  for (const [term, val] of Object.entries(smaller)) {
    if (larger[term] !== undefined) {
      dot += val * larger[term];
    }
  }
  return dot / (a.norm * b.norm);
}

/**
 * Huấn luyện toàn bộ mô hình từ tập trainSamples
 */
function trainModel(trainSamples, alpha = 0.5) {
  const N = trainSamples.length;
  const docFreq = {};
  const categoryCounts = {};
  const categoryTokenWeights = {};
  const categoryTotalWeight = {};
  const categoryLogPrices = {};
  const tokenizedDocs = [];

  for (const sample of trainSamples) {
    const titleTokens = tokenize(sample.title);
    const descTokens = tokenize(sample.description || '');
    const tokens = [...titleTokens, ...titleTokens, ...descTokens];
    tokenizedDocs.push(tokens);

    const uniqueTokens = new Set(tokens);
    for (const t of uniqueTokens) {
      docFreq[t] = (docFreq[t] || 0) + 1;
    }

    const cat = sample.category;
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    if (!categoryTokenWeights[cat]) {
      categoryTokenWeights[cat] = {};
      categoryTotalWeight[cat] = 0;
      categoryLogPrices[cat] = [];
    }

    if (sample.price > 0) {
      const factor = CONDITION_FACTOR[sample.condition] || 0.64;
      const normalizedBasePrice = sample.price / factor;
      categoryLogPrices[cat].push(Math.log(normalizedBasePrice));
    }
  }

  const idf = {};
  const vocabSize = Object.keys(docFreq).length;
  for (const [term, df] of Object.entries(docFreq)) {
    idf[term] = Math.log((N + 1) / (df + 1)) + 1;
  }

  const priceReferenceCorpus = [];
  for (let i = 0; i < N; i++) {
    const sample = trainSamples[i];
    const cat = sample.category;
    const { vec, norm } = buildTfIdfVector(tokenizedDocs[i], idf);

    for (const [term, w] of Object.entries(vec)) {
      categoryTokenWeights[cat][term] = (categoryTokenWeights[cat][term] || 0) + w;
      categoryTotalWeight[cat] += w;
    }

    if (sample.price > 0) {
      const factor = CONDITION_FACTOR[sample.condition] || 0.64;
      priceReferenceCorpus.push({
        title: sample.title,
        category: cat,
        condition: sample.condition,
        price: sample.price,
        basePrice: sample.price / factor,
        vec,
        norm
      });
    }
  }

  const categories = Object.keys(categoryCounts).sort();
  const priors = {};
  const categoryMeanBasePrice = {};

  for (const cat of categories) {
    priors[cat] = Math.log(categoryCounts[cat] / N);
    const logs = categoryLogPrices[cat];
    const meanLog = logs.length ? logs.reduce((s, v) => s + v, 0) / logs.length : Math.log(120000);
    categoryMeanBasePrice[cat] = Math.exp(meanLog);
  }

  return {
    version: '1.2.0',
    trainedAt: new Date().toISOString(),
    trainSize: N,
    vocabSize,
    alpha,
    categories,
    priors,
    idf,
    categoryTokenWeights,
    categoryTotalWeight,
    categoryMeanBasePrice,
    priceReferenceCorpus
  };
}

/**
 * Dự đoán danh mục từ tiêu đề + mô tả (TF-IDF + Multinomial Naive Bayes)
 */
function predictCategory(model, title, description = '') {
  const titleTokens = tokenize(title || '');
  const descTokens = tokenize(description || '');
  const tokens = [...titleTokens, ...titleTokens, ...descTokens];
  const { vec } = buildTfIdfVector(tokens, model.idf);

  const scores = [];
  const { alpha, vocabSize } = model;

  for (const cat of model.categories) {
    let logProb = model.priors[cat];
    const denom = model.categoryTotalWeight[cat] + alpha * vocabSize;
    const catWeights = model.categoryTokenWeights[cat];
    const termContributions = [];

    for (const [term, tfidfW] of Object.entries(vec)) {
      const countInCat = catWeights[term] || 0;
      const condLogProb = Math.log((countInCat + alpha) / denom);
      logProb += tfidfW * condLogProb;
      if (!term.startsWith('nf:') && countInCat > 0) {
        termContributions.push({ term: term.replace(/_/g, ' '), score: tfidfW * (countInCat / denom) });
      }
    }

    termContributions.sort((a, b) => b.score - a.score);
    scores.push({
      category: cat,
      logProb,
      keywords: termContributions.slice(0, 4).map((k) => k.term)
    });
  }

  const maxLog = Math.max(...scores.map((s) => s.logProb));
  const featureCount = Math.max(1, Object.keys(vec).length);
  const temp = Math.max(10, featureCount * 2.8);
  const exps = scores.map((s) => Math.exp((s.logProb - maxLog) / temp));
  const sumExp = exps.reduce((a, b) => a + b, 0);

  const ranked = scores
    .map((s, idx) => ({
      category: s.category,
      confidence: Number(((exps[idx] / sumExp) * 100).toFixed(1)),
      keywords: s.keywords
    }))
    .sort((a, b) => b.confidence - a.confidence);

  return {
    predictedCategory: ranked[0]?.category || 'Các sản phẩm khác',
    confidence: ranked[0]?.confidence || 0,
    topPredictions: ranked.slice(0, 3),
    matchedKeywords: ranked[0]?.keywords || []
  };
}

/**
 * Dự báo khoảng giá bán hợp lý (Weighted TF-IDF KNN + Hệ số tình trạng sản phẩm)
 */
function predictPrice(model, { title = '', description = '', category = null, condition = 'used' }, k = 7) {
  const condFactor = CONDITION_FACTOR[condition] || CONDITION_FACTOR.used;
  const targetCategory = category || predictCategory(model, title, description).predictedCategory;

  const titleTokens = tokenize(title);
  const descTokens = tokenize(description);
  const queryVec = buildTfIdfVector([...titleTokens, ...titleTokens, ...descTokens], model.idf);

  const scored = (model.priceReferenceCorpus || []).map((item) => {
    const textSim = cosineSimilarity(queryVec, item);
    const catBoost = item.category === targetCategory ? 0.25 : 0;
    const totalSim = textSim + catBoost;
    return { item, textSim, totalSim };
  });

  scored.sort((a, b) => b.totalSim - a.totalSim);
  const neighbors = scored.slice(0, k).filter((n) => n.totalSim > 0.08);

  let estimatedBasePrice;
  if (neighbors.length > 0 && neighbors[0].textSim > 0.12) {
    let weightedLogSum = 0;
    let weightSum = 0;
    for (const n of neighbors) {
      const w = Math.pow(n.totalSim, 2.2);
      weightedLogSum += w * Math.log(n.item.basePrice);
      weightSum += w;
    }
    estimatedBasePrice = Math.exp(weightedLogSum / weightSum);
  } else {
    estimatedBasePrice = model.categoryMeanBasePrice?.[targetCategory] || 120000;
  }

  const rawSuggested = estimatedBasePrice * condFactor;
  const roundTo5k = (val) => Math.max(15000, Math.round(val / 5000) * 5000);

  const suggestedPrice = roundTo5k(rawSuggested);
  const minPrice = roundTo5k(rawSuggested * 0.85);
  const maxPrice = Math.max(minPrice + 10000, roundTo5k(rawSuggested * 1.15));

  return {
    suggestedPrice,
    minPrice,
    maxPrice,
    conditionFactor: condFactor,
    referenceItems: neighbors.slice(0, 3).map((n) => ({
      title: n.item.title,
      price: n.item.price,
      condition: n.item.condition,
      similarity: Number((Math.min(1, n.textSim) * 100).toFixed(1))
    }))
  };
}

/**
 * Hệ thống Gợi ý sản phẩm dựa trên nội dung (Content-Based Filtering)
 */
function buildCatalogTfIdf(products) {
  const N = products.length || 1;
  const docFreq = {};
  const docs = products.map((p) => {
    const titleTokens = tokenize(p.title || '');
    const descTokens = tokenize(p.description || '');
    const catTokens = tokenize(p.categoryId?.name || p.category || '');
    const tokens = [...titleTokens, ...titleTokens, ...catTokens, ...descTokens];
    const uniq = new Set(tokens);
    for (const t of uniq) docFreq[t] = (docFreq[t] || 0) + 1;
    return tokens;
  });

  const idf = {};
  for (const [term, df] of Object.entries(docFreq)) {
    idf[term] = Math.log((N + 1) / (df + 1)) + 1;
  }

  const vectors = docs.map((tokens) => buildTfIdfVector(tokens, idf));
  return { idf, vectors };
}

function getCategoryAffinity(catNameA, catNameB, catIdA, catIdB) {
  if ((catIdA && catIdB && catIdA === catIdB) || (catNameA && catNameB && catNameA === catNameB)) {
    return 1.0;
  }
  if (catNameA && catNameB) {
    for (const group of RELATED_CATEGORY_GROUPS) {
      if (group.includes(catNameA) && group.includes(catNameB)) {
        return 0.5;
      }
    }
  }
  return 0;
}

function computeProductPairSimilarity(pA, vecA, pB, vecB) {
  const textSim = cosineSimilarity(vecA, vecB);

  const catIdA = String(pA.categoryId?._id || pA.categoryId || '');
  const catIdB = String(pB.categoryId?._id || pB.categoryId || '');
  const catNameA = pA.categoryId?.name || pA.category || '';
  const catNameB = pB.categoryId?.name || pB.category || '';
  const catAffinity = getCategoryAffinity(catNameA, catNameB, catIdA, catIdB);
  const sameCat = catAffinity === 1.0 ? 1 : 0;

  let priceSim = 0.5;
  if (pA.price > 0 && pB.price > 0) {
    const diffRatio = Math.abs(pA.price - pB.price) / Math.max(pA.price, pB.price, 1);
    priceSim = Math.max(0, 1 - diffRatio);
  } else if (pA.transactionType === 'exchange_only' && pB.transactionType === 'exchange_only') {
    priceSim = 1;
  }

  const condDiff = Math.abs((CONDITION_ORDER[pA.condition] ?? 1) - (CONDITION_ORDER[pB.condition] ?? 1));
  const condSim = 1 - condDiff / 3;

  const score = 0.40 * textSim + 0.45 * catAffinity + 0.10 * priceSim + 0.05 * condSim;
  return {
    score: Number(score.toFixed(4)),
    similarityPercent: Math.min(99, Math.round(score * 100)),
    breakdown: {
      textSim: Number(textSim.toFixed(3)),
      sameCat,
      catAffinity,
      priceSim: Number(priceSim.toFixed(3)),
      condSim: Number(condSim.toFixed(3))
    }
  };
}

function recommendSimilarProducts(targetProduct, allAvailableProducts, limit = 4) {
  const targetId = String(targetProduct._id || targetProduct.id);
  const catalog = [targetProduct, ...allAvailableProducts.filter((p) => String(p._id || p.id) !== targetId)];
  const { vectors } = buildCatalogTfIdf(catalog);
  const targetVec = vectors[0];

  const candidates = [];
  for (let i = 1; i < catalog.length; i++) {
    const p = catalog[i];
    const sim = computeProductPairSimilarity(targetProduct, targetVec, p, vectors[i]);
    candidates.push({
      product: p,
      score: sim.score,
      similarityPercent: sim.similarityPercent
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, limit);
}

function recommendForUser(seedProducts, allAvailableProducts, limit = 4) {
  if (!seedProducts || seedProducts.length === 0) return [];

  const seedIds = new Set(seedProducts.map((p) => String(p._id || p.id)));
  const candidates = allAvailableProducts.filter((p) => !seedIds.has(String(p._id || p.id)));
  const combined = [...seedProducts, ...candidates];
  const { vectors } = buildCatalogTfIdf(combined);

  const seedCount = seedProducts.length;
  const scored = candidates.map((cand, idx) => {
    const candVec = vectors[seedCount + idx];
    let bestScore = 0;

    for (let s = 0; s < seedCount; s++) {
      const recencyWeight = Math.max(0.55, Math.pow(0.85, s));
      const sim = computeProductPairSimilarity(seedProducts[s], vectors[s], cand, candVec);
      const weightedScore = sim.score * recencyWeight;
      if (weightedScore > bestScore) {
        bestScore = weightedScore;
      }
    }

    return {
      product: cand,
      score: Number(bestScore.toFixed(4)),
      similarityPercent: Math.min(99, Math.round(bestScore * 100))
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

let cachedModel = null;
const MODEL_PATH = path.join(__dirname, 'model.json');

function loadTrainedModel() {
  if (cachedModel) return cachedModel;
  if (fs.existsSync(MODEL_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));
    if (parsed.priceReferenceCorpus) {
      cachedModel = parsed;
      return cachedModel;
    }
  }
  const datasetPath = path.join(__dirname, 'dataset.json');
  let dataset;
  if (fs.existsSync(datasetPath)) {
    dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  } else {
    const { generateDataset } = require('./generateDataset');
    dataset = generateDataset(40);
    fs.writeFileSync(datasetPath, JSON.stringify(dataset, null, 2), 'utf8');
  }
  cachedModel = trainModel(dataset);
  fs.writeFileSync(MODEL_PATH, JSON.stringify(cachedModel), 'utf8');
  return cachedModel;
}

module.exports = {
  CONDITION_FACTOR,
  trainModel,
  predictCategory,
  predictPrice,
  recommendSimilarProducts,
  recommendForUser,
  loadTrainedModel
};
