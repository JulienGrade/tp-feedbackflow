export const state = {
    type: "",
    status: "",
    q: "",
    page: 1,
    limit: 12,
    pages: 1,
    total: 0
};

export const actor = {
    userId: localStorage.getItem("ff_userId") || "user_1234",
    role: localStorage.getItem("ff_role") || "user"
};

export let currentModalId = null;
export let currentModalItem = null;

export function setCurrentModalId(id) {
    currentModalId = id;
}

export function setCurrentModalItem(item) {
    currentModalItem = item;
}
