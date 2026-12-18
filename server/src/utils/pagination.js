function paginate(page, limit) {
  return { skip: (page - 1) * limit, take: limit };
}

function pageMeta(page, limit, total) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

module.exports = { paginate, pageMeta };
