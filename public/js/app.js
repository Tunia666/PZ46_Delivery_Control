"use strict";

const list = document.querySelector("#parcel-list");
const status = document.querySelector("#status");
const summary = document.querySelector("#summary");
const scenario = document.querySelector("#scenario");
const loadButton = document.querySelector("#load-button");
const cancelButton = document.querySelector("#cancel-button");

let activeController = null;
let serial = 0;

function setStatus(message, kind = "info") {
  status.textContent = message;
  status.dataset.kind = kind;
}

function renderParcels(items) {
  list.replaceChildren();

  if (!Array.isArray(items) || items.length === 0) {
    const emptyDiv = document.createElement("div");
    emptyDiv.className = "empty";
    emptyDiv.textContent = "Доставок по выбранному сценарию нет.";
    list.append(emptyDiv);
    summary.textContent = "Загружено доставок: 0";
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "parcel-card";

    const title = document.createElement("h3");
    title.textContent = `Отправление ${item.id}`;

    const recipient = document.createElement("p");
    recipient.textContent = `Получатель: ${item.recipient}`;

    const destination = document.createElement("p");
    destination.textContent = `Назначение: ${item.destination}`;

    const state = document.createElement("p");
    state.textContent = `Статус: ${item.state}`;

    card.append(title, recipient, destination, state);
    list.append(card);
  });

  summary.textContent = `Загружено доставок: ${items.length}`;
}

async function loadParcels() {
  if (activeController) {
    activeController.abort("new-request");
  }

  const controller = new AbortController();
  activeController = controller;
  const currentSerial = ++serial;

  let isTimedOut = false;
  const timeoutId = setTimeout(() => {
    isTimedOut = true;
    controller.abort("timeout");
  }, 2500);

  loadButton.disabled = true;
  cancelButton.disabled = false;
  setStatus("Выполняется запрос к серверу...", "loading");

  try {
    const mode = scenario.value;
    const response = await fetch(`/api/parcels?scenario=${encodeURIComponent(mode)}`, {
      signal: controller.signal,
    });

    if (currentSerial !== serial) return;

    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`);
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("INVALID_JSON");
    }

    if (currentSerial !== serial) return;

    const items = Array.isArray(data) ? data : data.items || [];
    renderParcels(items);
    setStatus("Данные успешно получены (HTTP 200).", "success");
  } catch (error) {
    if (currentSerial !== serial) return;

    if (error.name === "AbortError") {
      if (isTimedOut) {
        setStatus("Ошибка: превышено время ожидания (2500 мс).", "error");
      } else {
        setStatus("Запрос отменён пользователем.", "warning");
      }
    } else if (error.message.startsWith("HTTP_")) {
      const code = error.message.replace("HTTP_", "");
      setStatus(`Ошибка сервера: HTTP ${code}.`, "error");
    } else if (error.message === "INVALID_JSON") {
      setStatus("Ошибка данных: сервер вернул некорректный JSON.", "error");
    } else {
      setStatus("Сетевая ошибка: не удалось связаться с сервером.", "error");
    }
  } finally {
    clearTimeout(timeoutId);
    if (currentSerial === serial) {
      activeController = null;
      loadButton.disabled = false;
      cancelButton.disabled = true;
    }
  }
}

loadButton.addEventListener("click", loadParcels);

cancelButton.addEventListener("click", () => {
  if (activeController) {
    activeController.abort("manual");
  }
});
