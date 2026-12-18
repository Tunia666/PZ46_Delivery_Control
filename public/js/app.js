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
  list.innerHTML = "";
  summary.textContent = `Найдено доставок: ${items.length}`;

  if (items.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Доставки не найдены.";
    list.append(empty);
    return;
  }

  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "parcel-card";

    const title = document.createElement("strong");
    title.textContent = item.title || item.id || `Заказ #${item.number ?? ""}`;

    const info = document.createElement("span");
    const details = [item.recipient, item.address, item.status].filter(Boolean).join(" — ");
    info.textContent = details || JSON.stringify(item);

    li.append(title, info);
    list.append(li);
  });
}

async function loadParcels() {
  if (activeController) {
    activeController.abort("superseded");
  }

  const currentSerial = ++serial;
  const controller = new AbortController();
  activeController = controller;

  let isTimeout = false;
  const timer = setTimeout(() => {
    isTimeout = true;
    controller.abort("timeout");
  }, 2500);

  cancelButton.disabled = false;
  setStatus("Загрузка...", "info");

  try {
    const mode = encodeURIComponent(scenario.value);
    const response = await fetch(`/api/parcels?mode=${mode}`, {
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

    const items = Array.isArray(data) ? data : data.items;
    if (!Array.isArray(items)) {
      throw new Error("INVALID_JSON");
    }

    renderParcels(items);
    setStatus(
      items.length === 0
        ? "Список пуст."
        : `Успешно загружено доставок: ${items.length}.`,
      "success"
    );
  } catch (error) {
    if (currentSerial !== serial) return;

    if (error.name === "AbortError") {
      if (isTimeout) {
        setStatus("Превышено время ожидания (2500 мс).", "error");
      } else {
        setStatus("Запрос отменён пользователем.", "warning");
      }
    } else if (error.message.startsWith("HTTP_")) {
      const code = error.message.split("_")[1];
      setStatus(`Ошибка сервера (HTTP ${code}).`, "error");
    } else if (error.message === "INVALID_JSON") {
      setStatus("Ошибка: сервер вернул некорректный JSON.", "error");
    } else {
      setStatus("Сетевая ошибка: не удалось подключиться к серверу.", "error");
    }
  } finally {
    clearTimeout(timer);
    if (currentSerial === serial) {
      activeController = null;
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