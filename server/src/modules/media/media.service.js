// Placeholder until Cloudinary is wired up in Phase 5.
const resourceTypeFor = (lectureType) => (lectureType === 'PDF' ? 'raw' : 'video');
async function deleteAsset() {}
function assertOwnFolder() {}

module.exports = { resourceTypeFor, deleteAsset, assertOwnFolder };
