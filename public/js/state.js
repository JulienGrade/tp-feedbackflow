export const state = {
    type: "",
    status: "",
    q: "",
    page: 1,
    limit: 12,
    pages: 1,
    total: 0
};

const savedRole = localStorage.getItem("ff_role");
const savedUser = localStorage.getItem("ff_user");

export const actor = {
    userId: savedUser || "user_1234",
    role: savedRole || "user"
};

export function setActorRole(role) {
    actor.role = role;
    localStorage.setItem("ff_role", role);
}

export function setActorUser(userId) {
    actor.userId = userId;
    localStorage.setItem("ff_user", userId);
}

export let currentModalId = null;
export let currentModalItem = null;

export function setCurrentModalId(id) {
    currentModalId = id;
}

export function setCurrentModalItem(item) {
    currentModalItem = item;
}
