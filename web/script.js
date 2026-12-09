
const SUBJECTS = [
    {id:1,name:"Математический анализ",icon:"∫",color:"#4263eb"},
    {id:2,name:"Алгебра и геометрия",icon:"△",color:"#7048e8"},
    {id:3,name:"Информационные технологии и программирование",icon:"</>",color:"#0c8599"},
    {id:4,name:"Физика",icon:"⚛",color:"#e8590c"},
    {id:5,name:"Введение в специальность",icon:"✦",color:"#2f9e44"},
    {id:6,name:"Иностранный язык",icon:"En",color:"#d6336c"},
    {id:7,name:"История России",icon:"Ⅸ",color:"#a6611a"},
    {id:8,name:"Основы Российской государственности",icon:"§",color:"#c92a2a"},
    {id:9,name:"Введение в языкознание",icon:"Aa",color:"#5c7cfa"},
    {id:10,name:"Физическая культура и спорт",icon:"◎",color:"#37b24d"}
];

const $ = selector => document.querySelector(selector);

let currentUser = null;
let authMode = "login";
let homework = [];
let currentFilter = "upcoming";
let editingHomework = null;
let selectedSubjectId = null;

function applyTheme(theme) {
    if (theme !== "dark" && theme !== "light") {
        theme = "light";
    }

    document.documentElement.dataset.theme = theme;

    const icon = theme === "dark" ? "☀️" : "🌙";

    const buttons = [
        $("#themeButton"),
        $("#authThemeButton")
    ];

    buttons.forEach(button => {
        if (button) {
            button.textContent = icon;
            button.setAttribute(
                "aria-label",
                theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"
            );
        }
    });

    localStorage.setItem("homework_theme", theme);

    const themeColor = document.querySelector('meta[name="theme-color"]');

    if (themeColor) {
        themeColor.content = theme === "dark" ? "#141622" : "#f4f5fb";
    }
}

function toggleTheme() {
    const current = document.documentElement.dataset.theme;

    applyTheme(current === "dark" ? "light" : "dark");
}

applyTheme(localStorage.getItem("homework_theme") || "light");

$("#themeButton").addEventListener("click", toggleTheme);
$("#authThemeButton").addEventListener("click", toggleTheme);

async function api(method, url, body = null) {
    const options = {
        method,
        headers: {}
    };

    if (body !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (response.status === 204) {
        return null;
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || data.message || "Ошибка сервера");
    }

    return data;
}

function toast(message) {
    const element = $("#toast");

    element.textContent = message;
    element.classList.add("show");

    clearTimeout(element.timer);

    element.timer = setTimeout(() => {
        element.classList.remove("show");
    }, 2500);
}

function setAuthMode(mode) {
    authMode = mode;

    const register = mode === "register";

    $("#loginTab").classList.toggle("active", !register);
    $("#registerTab").classList.toggle("active", register);

    $("#authTitle").textContent = register
        ? "Создай аккаунт"
        : "С возвращением!";

    $("#authSubtitle").textContent = register
        ? "Зарегистрируйся и начни планировать учёбу."
        : "Войди, чтобы управлять своими домашними заданиями.";

    $("#nameField").hidden = !register;
    $("#loginField").hidden = !register;

    $("#authSubmit").textContent = register
        ? "Создать аккаунт"
        : "Войти";

    $("#authPassword").autocomplete = register
        ? "new-password"
        : "current-password";

    $("#authError").textContent = "";
}

$("#loginTab").addEventListener("click", () => {
    setAuthMode("login");
});

$("#registerTab").addEventListener("click", () => {
    setAuthMode("register");
});

$("#authForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#authSubmit");
    const error = $("#authError");

    error.textContent = "";

    const email = $("#authEmail").value.trim();
    const password = $("#authPassword").value;

    let payload;
    let url;

    if (authMode === "register") {
        const login = $("#authLogin").value.trim();

        if (login.length < 3 || login.length > 32) {
            error.textContent = "Логин должен содержать от 3 до 32 символов.";
            return;
        }

        if (password.length < 8 || password.length > 72) {
            error.textContent = "Пароль должен содержать от 8 до 72 символов.";
            return;
        }

        payload = {
            login,
            email,
            password,
            display_name: $("#authName").value.trim()
        };

        url = "/auth/register";
    } else {
        payload = {
            email,
            password
        };

        url = "/auth/login";
    }

    button.disabled = true;

    try {
        const user = await api("POST", url, payload);

        sessionStorage.setItem("homework_user", JSON.stringify(user));

        showApp(user);
        $("#authForm").reset();

        toast(authMode === "register"
            ? "Аккаунт успешно создан!"
            : "Добро пожаловать!");

    } catch (err) {
        error.textContent = err.message;
    } finally {
        button.disabled = false;
    }
});

function showAuth() {
    currentUser = null;

    $("#authScreen").hidden = false;
    $("#appScreen").hidden = true;
    $("#addButton").hidden = true;

    setAuthMode("login");
}

function showApp(user) {
    currentUser = user;

    $("#authScreen").hidden = true;
    $("#appScreen").hidden = false;
    $("#addButton").hidden = false;

    const name = user.display_name || user.login || user.email || "Пользователь";

    $("#userName").textContent = name;
    $("#userAvatar").textContent = name.charAt(0).toUpperCase();

    $("#userRole").textContent =
        user.role === "admin" ? "Администратор" :
        user.role === "moderator" ? "Модератор" :
        "Ученик";

    $("#today").textContent = new Date().toLocaleDateString("ru-RU", {
        weekday: "long",
        day: "numeric",
        month: "long"
    });

    loadHomework();
}

$("#logoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem("homework_user");
    showAuth();
});

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function todayKey() {
    return dateKey(new Date());
}

function formatDate(value) {
    const date = new Date(value + "T00:00:00");

    return date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long"
    });
}

function subjectById(id) {
    return SUBJECTS.find(s => s.id === Number(id)) || {
        id,
        name: "Предмет",
        icon: "?",
        color: "#888888"
    };
}

async function loadHomework() {
    $("#homeworkList").innerHTML =
        '<div class="empty">Загрузка заданий...</div>';

    try {
        const result = await api("GET", "/homeworks");

        homework = Array.isArray(result) ? result : [];

        renderHomework();
    } catch (err) {
        $("#homeworkList").innerHTML = `
            <div class="empty">
                <div class="emoji">⚠️</div>
                <b>Не удалось загрузить задания</b>
                ${escapeHTML(err.message)}
                <br><br>
                <button class="primary" id="retryButton">Повторить</button>
            </div>
        `;

        $("#retryButton").addEventListener("click", loadHomework);
    }
}

function renderHomework() {
    const today = todayKey();

    const overdue = homework.filter(h => h.due_date.slice(0, 10) < today);
    const todayTasks = homework.filter(h => h.due_date.slice(0, 10) === today);

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const tomorrowTasks = homework.filter(
        h => h.due_date.slice(0, 10) === dateKey(tomorrow)
    );

    $("#stats").innerHTML = `
        <div class="stat">
            <b>${todayTasks.length}</b>
            <span>На сегодня</span>
        </div>
        <div class="stat">
            <b>${tomorrowTasks.length}</b>
            <span>На завтра</span>
        </div>
        <div class="stat">
            <b style="color:${overdue.length ? "var(--danger)" : "inherit"}">
                ${overdue.length}
            </b>
            <span>Просрочено</span>
        </div>
    `;

    const filters = [
        ["upcoming", "Впереди"],
        ["all", "Все"],
        ["past", "Прошедшие"]
    ];

    $("#filters").innerHTML = filters.map(([key, title]) => `
        <button class="${currentFilter === key ? "active" : ""}" data-filter="${key}">
            ${title}
        </button>
    `).join("");

    let visible = [...homework];

    if (currentFilter === "upcoming") {
        visible = visible.filter(h => h.due_date.slice(0, 10) >= today);
    }

    if (currentFilter === "past") {
        visible = visible.filter(h => h.due_date.slice(0, 10) < today);
    }

    visible.sort((a, b) => a.due_date.localeCompare(b.due_date));

    if (currentFilter === "past") {
        visible.reverse();
    }

    $("#taskCount").textContent = `${visible.length} заданий`;

    if (!visible.length) {
        $("#homeworkList").innerHTML = `
            <div class="empty">
                <div class="emoji">🎉</div>
                <b>Заданий пока нет</b>
                Нажми на плюс, чтобы добавить домашнее задание.
            </div>
        `;
        return;
    }

    const groups = {};

    visible.forEach(hw => {
        const date = hw.due_date.slice(0, 10);

        if (!groups[date]) {
            groups[date] = [];
        }

        groups[date].push(hw);
    });

    let html = "";

    for (const date in groups) {
        html += `
            <h2 class="section-title">
                ${formatDate(date)}
                <span style="color:var(--muted);font-size:13px">
                    · ${groups[date].length}
                </span>
            </h2>
        `;

        groups[date].forEach(hw => {
            const subject = subjectById(hw.subject_id);

            html += `
                <button class="homework-card" data-id="${Number(hw.id)}">
                    <div class="subject-icon"
                        style="background:${subject.color}20;color:${subject.color}">
                        ${escapeHTML(subject.icon)}
                    </div>

                    <div class="card-content">
                        <div class="card-subject" style="color:${subject.color}">
                            ${escapeHTML(subject.name)}
                        </div>

                        <div class="card-title">
                            ${escapeHTML(hw.title)}
                        </div>

                        ${hw.description ? `
                            <div class="card-description">
                                ${escapeHTML(hw.description)}
                            </div>
                        ` : ""}

                        <div class="card-date">
                            Сдать до ${formatDate(date)}
                        </div>
                    </div>
                </button>
            `;
        });
    }

    $("#homeworkList").innerHTML = html;
}

$("#filters").addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");

    if (!button) return;

    currentFilter = button.dataset.filter;
    renderHomework();
});

function renderSubjects() {
    $("#subjectList").innerHTML = SUBJECTS.map(subject => {
        const selected = selectedSubjectId === subject.id;

        return `
            <button
                type="button"
                class="subject-option ${selected ? "selected" : ""}"
                data-subject="${subject.id}">
                <span style="color:${subject.color};font-weight:bold">
                    ${escapeHTML(subject.icon)}
                </span>
                ${escapeHTML(subject.name)}
            </button>
        `;
    }).join("");
}

function openHomeworkForm(hw = null) {
    editingHomework = hw;

    $("#modalTitle").textContent = hw
        ? "Редактировать домашку"
        : "Новая домашка";

    $("#hwTitle").value = hw ? hw.title : "";
    $("#hwDescription").value = hw ? hw.description || "" : "";

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    $("#hwDate").value = hw
        ? hw.due_date.slice(0, 10)
        : dateKey(tomorrow);

    selectedSubjectId = hw ? Number(hw.subject_id) : null;

    $("#deleteButton").hidden = !hw;

    renderSubjects();

    $("#homeworkDialog").showModal();
}

$("#addButton").addEventListener("click", () => {
    openHomeworkForm();
});

$("#cancelButton").addEventListener("click", () => {
    $("#homeworkDialog").close();
});

$("#subjectList").addEventListener("click", event => {
    const button = event.target.closest("[data-subject]");

    if (!button) return;

    selectedSubjectId = Number(button.dataset.subject);

    renderSubjects();
});

$("#homeworkForm").addEventListener("submit", async event => {
    event.preventDefault();

    const title = $("#hwTitle").value.trim();
    const date = $("#hwDate").value;
    const description = $("#hwDescription").value.trim();

    if (!title) {
        toast("Введите название задания");
        return;
    }

    if (!selectedSubjectId) {
        toast("Выберите предмет");
        return;
    }

    if (!date) {
        toast("Выберите дату");
        return;
    }

    const body = {
        title,
        subject_id: selectedSubjectId,
        due_date: date,
        description
    };

    const button = $("#saveButton");
    button.disabled = true;

    try {
        if (editingHomework) {
            await api("PUT", `/homeworks/${editingHomework.id}`, body);
            toast("Изменения сохранены");
        } else {
            await api("POST", "/homeworks", body);
            toast("Домашнее задание добавлено");
        }

        $("#homeworkDialog").close();

        await loadHomework();
    } catch (err) {
        toast(err.message);
    } finally {
        button.disabled = false;
    }
});

$("#deleteButton").addEventListener("click", async () => {
    if (!editingHomework) return;

    if (!confirm("Ты действительно хочешь удалить это задание?")) {
        return;
    }

    try {
        await api("DELETE", `/homeworks/${editingHomework.id}`);

        $("#homeworkDialog").close();

        toast("Задание удалено");

        await loadHomework();
    } catch (err) {
        toast(err.message);
    }
});

$("#homeworkList").addEventListener("click", event => {
    const card = event.target.closest("[data-id]");

    if (!card) return;

    const id = Number(card.dataset.id);

    const hw = homework.find(item => Number(item.id) === id);

    if (hw) {
        openHomeworkForm(hw);
    }
});

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

try {
    const savedUser = sessionStorage.getItem("homework_user");

    if (savedUser) {
        showApp(JSON.parse(savedUser));
    } else {
        showAuth();
    }
} catch {
    sessionStorage.removeItem("homework_user");
    showAuth();
}
