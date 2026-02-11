module.exports = {
    ...require("./handlers/list.handler"),
    ...require("./handlers/detail.handler"),
    ...require("./handlers/create.handler"),
    ...require("./handlers/patch.handler"),
    ...require("./handlers/delete.handler"),
    ...require("./handlers/tags.handler"),
    ...require("./handlers/comments.handler"),
    ...require("./handlers/votes.handler"),
    ...require("./handlers/status.handler")
};
