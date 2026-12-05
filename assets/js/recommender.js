/**
 * Thuật toán Gợi ý Sách Thông minh (Hybrid Recommender System)
 * Chuyển đổi nguyên bản từ library/recommender.py:
 * - Collaborative Filtering (70%) dùng Cosine Similarity trên vector lượt mượn theo khoa/ngành.
 * - Content-Based Filtering (30%) theo khoa/ngành sách đã mượn.
 * - Cold Start: bạn đọc chưa từng mượn -> gợi ý sách phổ biến nhất thư viện.
 */
(function (global) {
  'use strict';

  const W_COLLABORATIVE = 0.7;
  const W_CONTENT = 0.3;

  function categoryVector(memberId, loans, bookMap) {
    const vec = {};
    for (const loan of loans) {
      if (loan.memberId !== memberId) continue;
      const book = bookMap.get(loan.bookId);
      if (!book) continue;
      const catId = book.categoryId;
      vec[catId] = (vec[catId] || 0) + 1;
    }
    return vec;
  }

  function cosine(a, b) {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (const k in a) {
      normA += a[k] * a[k];
      if (b[k]) {
        dot += a[k] * b[k];
      }
    }
    for (const k in b) {
      normB += b[k] * b[k];
    }
    if (!normA || !normB) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  function popularityMap(loans) {
    const pop = {};
    for (const loan of loans) {
      pop[loan.bookId] = (pop[loan.bookId] || 0) + 1;
    }
    return pop;
  }

  function normalizeScores(map) {
    const values = Object.values(map);
    const best = values.length ? Math.max(...values) : 1;
    const divisor = best || 1;
    const out = {};
    for (const k of Object.keys(map)) {
      out[k] = (map[k] / divisor) * 10;
    }
    return out;
  }

  function recommendForMember(memberId, state, topN = 6) {
    const { books, members, loans } = state;
    const bookMap = new Map(books.map((b) => [b.id, b]));
    const borrowedIds = new Set(
      loans.filter((l) => l.memberId === memberId).map((l) => l.bookId)
    );
    const myVector = categoryVector(memberId, loans, bookMap);

    // Cold start: bạn đọc mới chưa mượn cuốn nào
    if (borrowedIds.size === 0) {
      const pop = popularityMap(loans);
      const topIds = Object.keys(pop)
        .map(Number)
        .sort((a, b) => pop[b] - pop[a])
        .slice(0, topN);

      return topIds
        .filter((id) => bookMap.has(id))
        .map((id) => ({
          book: bookMap.get(id),
          score: pop[id],
          reason: 'Sách được mượn nhiều nhất trong thư viện',
        }));
    }

    // 1) Collaborative filtering
    const collab = {};
    const reasons = {};
    for (const other of members) {
      if (other.id === memberId) continue;
      const otherVec = categoryVector(other.id, loans, bookMap);
      const sim = cosine(myVector, otherVec);
      if (sim <= 0) continue;

      for (const loan of loans) {
        if (loan.memberId !== other.id) continue;
        const bId = loan.bookId;
        collab[bId] = (collab[bId] || 0) + sim;
        if (!reasons[bId]) {
          reasons[bId] = `Bạn đọc có gu mượn tương tự (độ giống ${Math.round(sim * 100)}%) cũng mượn`;
        }
      }
    }

    // 2) Content-based filtering
    const content = {};
    for (const book of books) {
      if (myVector[book.categoryId]) {
        content[book.id] = myVector[book.categoryId];
      }
    }

    const collabN = normalizeScores(collab);
    const contentN = normalizeScores(content);
    const allIds = new Set([
      ...Object.keys(collabN).map(Number),
      ...Object.keys(contentN).map(Number),
    ]);

    const scored = [];
    for (const bookId of allIds) {
      if (borrowedIds.has(bookId) || !bookMap.has(bookId)) continue;
      const score =
        W_COLLABORATIVE * (collabN[bookId] || 0) +
        W_CONTENT * (contentN[bookId] || 0);
      let reason = 'Sách phù hợp theo lịch sử mượn';
      if (reasons[bookId]) {
        reason = reasons[bookId];
      } else if (contentN[bookId]) {
        reason = 'Cùng khoa / ngành với sách bạn đã mượn';
      }
      scored.push({
        book: bookMap.get(bookId),
        score: Math.round(score * 10) / 10,
        reason,
      });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topN);
  }

  global.MuceRecommender = {
    recommendForMember,
  };
})(window);
