const { ObjectId } = require("mongodb");

function isObjectIdString(value) {
    return typeof value === "string" && /^[a-fA-F0-9]{24}$/.test(value);
}

async function resolveExistingDoc(collection, id) {
    if (!isObjectIdString(id)) return null;
    const _id = new ObjectId(id);
    const exists = await collection.findOne({ _id }, { projection: { _id: 1 } });
    return exists ? { _id } : null;
}

module.exports = { isObjectIdString, resolveExistingDoc };
