"use strict"; // 使用嚴格模式，避免不小心建立沒有宣告的變數

// ==================== 一、取得 HTML 元素、共用變數（一定要放最前面，下面的程式都會用到） ====================
// querySelector 會找出符合選擇器的第一個元素
const addButton = document.querySelector(".add-task-button"); // 取得上方的「＋ Add Task」按鈕
const editor = document.querySelector(".todo-editor"); // 取得新增與編輯共用的表單
const titleInput = editor.elements.title; // 取得 name="title" 的標題輸入框
const completedInput = editor.elements.completed; // 取得表單中的完成勾選框
const dateInput = editor.elements.dueDate; // 取得截止日期欄位
const timeInput = editor.elements.dueTime; // 取得截止時間欄位
const commentInput = editor.elements.comment; // 取得備註輸入框
const fileInput = editor.elements.attachment; // 取得原生選檔欄位
const editorStar = editor.querySelector(".todo-star-button"); // 取得表單中的星號按鈕
const deleteButton = editor.querySelector(".todo-delete-button"); // 取得表單中的刪除按鈕
const editorPen = editor.querySelector(".todo-edit-button"); // 取得表單中藍色鉛筆按鈕
const cancelButton = editor.querySelector(".todo-editor-cancel"); // 取得取消按鈕
const submitText = editor.querySelector(".todo-editor-submit span"); // 只取得送出按鈕的文字，避免改掉加號 SVG
const fileNameText = editor.querySelector(".todo-file-name"); // 取得顯示所選檔名的文字區
const fileInfo = editor.querySelector(".todo-file-info"); // 取得檔名與上傳時間的區塊
const list = document.querySelector(".todo-list"); // 取得放置待辦卡片的清單
const template = document.querySelector("#todo-template"); // 取得卡片範本，之後複製它來建立每張卡片
const countText = document.querySelector(".todo-count"); // 取得顯示待辦數量的文字
const emptyText = document.querySelector(".todo-empty"); // 取得空清單提示
const storageText = document.querySelector(".todo-storage-message"); // 取得儲存失敗提示，與一般操作結果分開顯示
const tabs = document.querySelectorAll("nav button"); // 取得上方三個篩選按鈕
const filters = ["all", "progress", "completed"]; // 依按鈕順序對應全部、未完成與已完成
const deadlineControls = editor.querySelectorAll(".todo-deadline-control"); // 取得日期與時間的外層容器

// 共用變數：todos 是所有待辦資料，不直接把 HTML 當作資料庫
const loadedData = loadTodos(); // 使用 storage.js 的函式讀取之前儲存的待辦
let todos = loadedData.todos; // 這個陣列保存所有待辦物件
let activeFilter = "all"; // 預設顯示 My Tasks 分頁
let editingId = null; // null 代表新增模式；有編號時代表正在編輯該筆待辦
let draftImportant = false; // 暫存表單中的星號狀態，送出前不改動原資料
let draftFileName = ""; // 暫存附件檔名；這個版本不會上傳或保存檔案內容
let returnFocusId = null; // 記住正在編輯的卡片，取消後可以把鍵盤焦點還給它

// ==================== 二、共用的資料小工具（表單、卡片都會用到） ====================
function findTodo(id) { // 依編號找出一筆待辦；找不到時回傳 undefined
  return todos.find(function (todo) { return todo.id === id; }); // 用唯一編號比對，不用容易重複的標題比對
}

function showStorageMessage(error) { // 顯示或隱藏讀取／儲存失敗的提示
  storageText.textContent = error; // 失敗時保留提示，不假裝已經成功保存
  storageText.hidden = error === ""; // 沒有錯誤時不顯示提示
}

function persistAndRender() { // 資料變更後，集中處理儲存與畫面更新
  showStorageMessage(loadedData.error || saveTodos(todos)); // 原資料讀取失敗時不覆寫它；否則嘗試儲存
  renderTodos(); // 用最新的 todos 陣列重畫清單
}

// ==================== 三、分頁（My Tasks / In Progress / Completed） ====================
// addEventListener 表示「發生某件事時，執行這段函式」
function matchesFilter(todo) { // 判斷一筆待辦是否符合目前分頁
  if (activeFilter === "progress") { // In Progress 只顯示未完成事項
    return !todo.completed; // completed 是 false 才通過
  }
  if (activeFilter === "completed") { // Completed 只顯示已完成事項
    return todo.completed; // completed 是 true 才通過
  }
  return true; // My Tasks 顯示全部事項
}

tabs.forEach(function (tab, index) { // 為三個分頁按鈕綁定篩選功能
  tab.type = "button"; // 明確指定分頁是一般按鈕
  tab.addEventListener("click", function () { // 點擊分頁時執行
    closeEditor(false); // 切換分頁前收起表單，不把焦點移回舊卡片
    activeFilter = filters[index]; // 記錄這個按鈕對應的篩選條件
    renderTodos(); // 根據新條件更新清單、空狀態與數量
    tab.focus(); // 保留焦點在剛選取的分頁
  });
});

// ==================== 四、Add Task 按鈕 ====================
addButton.addEventListener("click", function () { // 點擊上方新增入口時執行
  openEditor(); // 不傳待辦，表示開啟空白新增表單
});

// ==================== 五、表單（標題、星號、Deadline、File、Comment、Cancel / Add Task） ====================
function updateEditorStar() { // 更新表單星號，不立即修改清單中的待辦
  editor.classList.toggle("is-important", draftImportant); // 有星號時加上 class，交給 CSS 切換圖示
  editorStar.setAttribute("aria-pressed", String(draftImportant)); // 告訴讀屏軟體星號是否已開啟
  editorStar.setAttribute("aria-label", draftImportant ? "取消標記重要" : "標記重要"); // 讓按鈕名稱符合下一個可執行的動作
}

function updateFileDisplay() { // 依照表單草稿，更新檔名顯示
  fileNameText.textContent = draftFileName; // 顯示目前選擇或原本已保存的檔名
  fileInfo.hidden = draftFileName === ""; // 沒有檔名時，整個檔案資訊區都不顯示
}

function updateDeadlineHint(control) { // 更新一個日期或時間欄位的提示
  const input = control.querySelector("input"); // 找到這個容器中的原生輸入框
  const hint = control.querySelector(".todo-deadline-hint"); // 找到這個容器中的自訂提示文字
  const showHint = input.value === "" && document.activeElement !== input; // 只有空白且未取得焦點時才顯示提示
  hint.hidden = !showHint; // 顯示提示時移除 hidden，其他時間保留 hidden
  control.classList.toggle("is-showing-hint", showHint); // 讓 CSS 同時隱藏原生的空白提示，避免重疊
}

function refreshDeadlineHints() { // 開啟或重設表單後，一次更新兩個欄位的提示
  deadlineControls.forEach(function (control) { // 分別處理日期容器與時間容器
    updateDeadlineHint(control); // 使用同一個函式，避免重複寫日期與時間的邏輯
  });
}

function openEditor(todo = null) { // 沒傳待辦時新增，有傳待辦時編輯
  editor.reset(); // 清除上次的輸入內容，包括選檔欄位
  titleInput.setCustomValidity(""); // 清除上次的標題驗證錯誤
  const data = todo || { id: null, title: "", completed: false, important: false, dueDate: "", dueTime: "", comment: "", fileName: "" }; // 新增模式改用一組空白預設值，下面就不必每行判斷
  editingId = data.id; // 記住目前是新增（null）還是編輯
  returnFocusId = editingId; // 取消編輯時，盡量把焦點還給原卡片
  draftImportant = data.important; // 載入星號草稿
  draftFileName = data.fileName; // 載入附件檔名記錄
  titleInput.value = data.title; // 載入標題
  completedInput.checked = data.completed; // 載入完成狀態
  dateInput.value = data.dueDate; // 載入截止日期
  timeInput.value = data.dueTime; // 載入截止時間
  commentInput.value = data.comment; // 載入備註
  submitText.textContent = todo === null ? "Add Task" : "Save"; // 新增顯示 Add Task，編輯顯示 Save
  deleteButton.hidden = todo === null; // 只有編輯既有待辦時才能刪除
  editor.setAttribute("aria-label", todo === null ? "新增待辦事項" : "編輯待辦事項"); // 更新表單的無障礙名稱
  editor.hidden = false; // 顯示表單
  if (todo === null) { // 新增模式：表單放回清單上方，取代 Add Task 長條
    list.before(editor); // 表單回到清單外面的原位置
    addButton.hidden = true; // 收起上方新增入口，不再把兩塊疊在一起
  } else { // 編輯模式：保留 Add Task 長條，表單由 renderTodos 放到原卡片位置
    addButton.hidden = false; // 設計稿編輯時上方仍顯示 Add Task
  }
  updateEditorStar(); // 同步表單星號圖示
  updateFileDisplay(); // 同步檔名與移除按鈕
  refreshDeadlineHints(); // 同步日期與時間的空白提示
  renderTodos(); // 編輯時將原卡片暫時隱藏
  titleInput.focus(); // 將鍵盤焦點移到標題，方便直接輸入
}

function closeEditor(restoreFocus = true) { // 收起表單；切換分頁時可選擇不還原舊焦點
  list.before(editor); // 先把表單搬回清單外，避免重畫清單時被一起清掉
  editor.hidden = true; // 收起整份表單
  addButton.hidden = false; // 恢復上方新增入口
  editingId = null; // 結束編輯模式
  editor.reset(); // 清除未送出的草稿
  titleInput.setCustomValidity(""); // 清除舊的驗證錯誤
  renderTodos(); // 重新顯示被隱藏的原卡片與空清單提示
  if (restoreFocus) { // 一般取消或儲存後，需要把焦點還給可操作的元素
    if (returnFocusId === null) { // 新增模式沒有原卡片
      addButton.focus(); // 把焦點放回新增入口
    } else { // 編輯模式盡量回到原卡片
      focusCard(returnFocusId, ".todo-edit-button"); // 卡片不在目前分頁時，這個函式會改聚焦分頁按鈕
    }
  }
}

cancelButton.addEventListener("click", function () { // 點擊 Cancel 時執行
  closeEditor(); // 收起表單並丟棄未儲存的草稿
});

editorPen.setAttribute("aria-label", "收起編輯表單"); // 表單內的藍色鉛筆用來收起目前編輯區
editorPen.addEventListener("click", function () { // 讓表單中的鉛筆也具有實際操作功能
  cancelButton.click(); // 沿用取消按鈕的行為，避免重複寫一份取消邏輯
});

deleteButton.addEventListener("click", function () { // 點擊垃圾桶時執行
  if (editingId === null) { // 新增模式沒有原資料可以刪除
    return;
  }
  if (!confirm("確定要刪除這筆待辦嗎？刪除後無法復原。")) { // 先確認，避免誤刪
    return; // 按取消就什麼都不做
  }
  todos = todos.filter(function (todo) { // 建立一份不包含這筆待辦的新陣列
    return todo.id !== editingId; // 編號不同的待辦全部保留
  });
  returnFocusId = null; // 原卡片已經不存在，焦點改回 Add Task
  closeEditor(); // 收起表單
  persistAndRender(); // 儲存並更新清單與數量
});

editorStar.addEventListener("click", function () { // 點擊表單星號時，只更新草稿
  draftImportant = !draftImportant; // 反轉這次草稿的重要狀態
  updateEditorStar(); // 更新表單上的實心或空心星號
});

titleInput.addEventListener("input", function () { // 使用者重新輸入標題時執行
  titleInput.setCustomValidity(""); // 清除自訂驗證訊息，讓使用者可以再次送出
});

fileInput.addEventListener("change", function () { // 使用者完成選檔時執行
  const file = fileInput.files[0]; // 取得第一個選到的檔案；取消選檔時可能沒有檔案
  if (file) { // 確認真的選到檔案，才更換原檔名
    if (file.name.length > 255) { // 檔名過長時，不把無效資料寫入草稿
      fileInput.value = ""; // 清掉這次不接受的選檔結果
      alert("檔名過長，請使用 255 字以內的檔名。"); // 錯誤時用跳出視窗提醒，不占用版面
      return; // 不繼續覆寫原本的檔名記錄
    }
    draftFileName = file.name; // 只保存檔名，不讀取或上傳檔案內容
    updateFileDisplay(); // 顯示新的檔名與移除按鈕
  }
});

deadlineControls.forEach(function (control) { // 為日期與時間欄位共用同一組提示邏輯
  const input = control.querySelector("input"); // 取得目前容器的原生欄位
  const events = ["focus", "blur", "input", "change"]; // 操作、離開與變更值時都要同步提示
  events.forEach(function (eventName) { // 逐一綁定這四種事件
    input.addEventListener(eventName, function () { // 這個欄位發生事件時執行
      updateDeadlineHint(control); // 有值或正在操作時隱藏提示，空白離開時恢復
    });
  });
});

editor.addEventListener("submit", function (event) { // 新增與編輯共用同一個送出流程
  event.preventDefault(); // 阻止瀏覽器重新載入頁面，改由 JavaScript 處理資料
  const title = titleInput.value.trim(); // 去除標題前後空白，避免只輸入空格
  if (title === "") { // 檢查空白標題
    titleInput.setCustomValidity("請輸入待辦事項標題，不能只填空白。"); // 設定欄位驗證訊息
    titleInput.reportValidity(); // 請瀏覽器顯示訊息並指出錯誤欄位
    return; // 不新增或修改任何資料
  }
  const existing = findTodo(editingId); // 搜尋正在編輯的原始資料；新增模式會找不到
  const todo = { // 整理出一筆可儲存、可重畫的待辦資料
    id: existing ? existing.id : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10), // 編輯沿用編號，新增則產生新編號
    title: title, // 使用已去除前後空白的標題
    completed: completedInput.checked, // 保存表單中的完成勾選狀態
    important: draftImportant, // 保存表單中的重要狀態
    dueDate: dateInput.value, // 保存原生欄位提供的 yyyy-mm-dd 日期
    dueTime: timeInput.value, // 保存原生欄位提供的 HH:mm 時間
    comment: commentInput.value.trim(), // 保存備註，去掉前後多餘空白
    fileName: draftFileName, // 只保存附件名稱，不保存檔案內容
    createdAt: existing ? existing.createdAt : Date.now() // 編輯不改建立時間，避免排序跳動
  };
  if (!isValidTodo(todo)) { // 送出前再檢查一次資料格式與長度
    alert("資料格式不正確，請檢查標題、日期、時間與備註長度。"); // 錯誤時用跳出視窗提醒，不占用版面
    return; // 不儲存無效資料
  }
  if (existing) { // 已存在的待辦使用取代方式更新
    todos[todos.indexOf(existing)] = todo; // 用新資料取代這一筆，其他待辦保持原樣
  } else { // 新增模式把資料放進陣列
    todos.push(todo); // 加入新的待辦
  }
  closeEditor(); // 收起表單並恢復新增入口
  persistAndRender(); // 儲存資料、更新清單與數量
  if (existing) { // 儲存會再次重畫卡片，因此要在最後一次重畫後恢復焦點
    focusCard(todo.id, ".todo-edit-button"); // 編輯後回到這筆待辦，若已被篩選則回到分頁按鈕
  } else { // 新增完成後保留在新增入口，方便接著新增下一筆
    addButton.focus(); // 避免重新產生清單後讓鍵盤焦點掉回整個頁面
  }
});

editor.addEventListener("keydown", function (event) { // 讓鍵盤也能快速取消編輯
  if (event.key === "Escape" && !event.defaultPrevented) { // 使用者按下 Escape，且事件尚未被其他控制項處理時執行
    event.preventDefault(); // 阻止這次 Escape 再觸發其他頁面行為
    cancelButton.click(); // 沿用取消按鈕的處理流程
  }
});

// ==================== 六、卡片（勾選、星號、鉛筆、日期與圖示） ====================
function formatDeadline(todo) { // 將日期轉成卡片上的文字
  let text = ""; // 要顯示的文字，先準備空白

  if (todo.dueDate !== "") { // 有填日期
    const parts = todo.dueDate.split("-"); // "2019-06-18" 拆成 ["2019", "06", "18"]
    const year = Number(parts[0]); // 2019
    const month = Number(parts[1]); // 6（Number 會去掉前面的 0）
    const day = Number(parts[2]); // 18
    const thisYear = new Date().getFullYear(); // 今年，例如 2026

    if (year === thisYear) { // 今年的日期
      text = month + "/" + day; // 顯示 6/18
    } else { // 不是今年
      text = year + "/" + month + "/" + day; // 顯示 2019/6/18
    }
  }

  if (todo.dueTime !== "") { // 有填時間
    if (text === "") { // 沒有日期，只有時間
      text = todo.dueTime; // 顯示 09:30
    } else { // 日期和時間都有
      text = text + " " + todo.dueTime; // 顯示 6/18 09:30
    }
  }

  return text; // 回傳卡片要顯示的文字
}

function createTodoCard(todo) { // 把一筆資料轉成一張待辦卡片
  const card = template.content.firstElementChild.cloneNode(true); // 深層複製範本，連 SVG 一起保留
  const checkbox = card.querySelector('input[type="checkbox"]'); // 取得卡片中的完成勾選框
  const title = card.querySelector(".todo-title"); // 取得標題文字位置
  const star = card.querySelector(".todo-star-button"); // 取得標記重要按鈕
  const edit = card.querySelector(".todo-edit-button"); // 取得編輯按鈕
  const date = card.querySelector(".todo-date"); // 取得日期資訊區
  const details = card.querySelector(".todo-details"); // 取得整個附加資訊列
  const fileIcon = card.querySelector(".todo-file-icon"); // 取得附件圖示
  const commentIcon = card.querySelector(".todo-comment-icon"); // 取得備註圖示
  card.dataset.id = todo.id; // 用 data-id 把卡片連結到待辦資料
  card.classList.toggle("is-important", todo.important); // 重要事項使用淡黃色卡片與實心星星
  card.classList.toggle("is-completed", todo.completed); // 已完成事項另外標記，供 CSS 調整優先順序外觀
  title.textContent = todo.title; // 以純文字顯示標題，即使輸入 HTML 也不會執行
  title.title = todo.title; // 滑鼠停在標題上時，可查看完整文字
  checkbox.checked = todo.completed; // 依資料還原勾選狀態，CSS 會同步顯示刪除線
  checkbox.setAttribute("aria-label", (todo.completed ? "標記為未完成：" : "標記為已完成：") + todo.title); // 清楚描述勾選框的用途
  star.setAttribute("aria-pressed", String(todo.important)); // 將星號開關狀態提供給讀屏軟體
  star.setAttribute("aria-label", (todo.important ? "取消重要：" : "標記重要：") + todo.title); // 加上待辦名稱，區分每張卡片的按鈕
  edit.setAttribute("aria-label", "編輯：" + todo.title); // 讓編輯按鈕具有明確名稱
  const hasDate = todo.dueDate !== "" || todo.dueTime !== ""; // 有日期或時間
  const hasFile = todo.fileName !== ""; // 有附件
  const hasComment = todo.comment !== ""; // 有備註
  date.hidden = !hasDate; // 沒有日期與時間時不顯示日曆資訊
  date.querySelector(".todo-date-text").textContent = formatDeadline(todo); // 填入整理過的日期與時間
  fileIcon.toggleAttribute("hidden", !hasFile); // 沒有附件時隱藏圖示；SVG 不能用 .hidden，所以改用 toggleAttribute
  commentIcon.toggleAttribute("hidden", !hasComment); // 沒有備註時隱藏圖示
  details.hidden = !hasDate && !hasFile && !hasComment; // 三種資訊都沒有時，整列一起隱藏
  checkbox.addEventListener("change", function () { // 使用者勾選或取消完成時執行
    todo.completed = checkbox.checked; // 把勾選狀態寫回資料
    persistAndRender(); // 保存變更並同步分頁、數量與畫面
    focusCard(todo.id, 'input[type="checkbox"]'); // 重畫後保留合理的鍵盤焦點
  });
  star.addEventListener("click", function () { // 使用者點擊卡片星號時執行
    todo.important = !todo.important; // 將重要狀態反轉，true 變 false，false 變 true
    persistAndRender(); // 保存星號與排序結果
    focusCard(todo.id, ".todo-star-button"); // 重新排序後將焦點放回這筆待辦的星號
  });
  edit.addEventListener("click", function () { // 使用者點擊鉛筆時執行
    openEditor(todo); // 將這筆資料帶入共用表單
  });
  return card; // 把完成設定的卡片交給清單顯示
}

function focusCard(id, selector) { // 重新產生清單後，找回原操作位置，避免鍵盤焦點消失
  const cards = list.querySelectorAll(".todo-item"); // 取得目前畫面中的所有卡片
  for (const card of cards) { // 逐張比對待辦編號
    if (card.dataset.id === id && !card.hidden) { // 只把焦點放回仍在目前分頁顯示的卡片
      card.querySelector(selector).focus(); // 將焦點放回指定的勾選框或按鈕
      return; // 找到後就結束，不再繼續搜尋
    }
  }
  tabs[filters.indexOf(activeFilter)].focus(); // 卡片因篩選而消失時，把焦點放回目前分頁按鈕
}

// ==================== 七、清單與 tasks left 數量 ====================
function renderTodos() { // 依照資料與目前分頁產生清單
  list.replaceChildren(); // 先清除舊卡片，避免每次更新都重複加入
  const visibleTodos = todos.filter(matchesFilter); // 只留下符合目前分頁的待辦
  visibleTodos.sort(function (first, second) { // 排序的是篩選後的新陣列，不改動原始資料順序
    if (first.completed !== second.completed) { // 已完成與未完成不同時，先比較完成狀態
      return Number(first.completed) - Number(second.completed); // 未完成排前面，已完成排後面
    }
    if (first.important !== second.important) { // 同樣完成狀態下，再比較星號
      return Number(second.important) - Number(first.important); // 重要事項排在同組前面
    }
    return first.createdAt - second.createdAt; // 其他情況依建立時間排列，保持順序穩定
  });
  visibleTodos.forEach(function (todo) { // 逐筆建立目前分頁中的待辦卡片
    if (todo.id === editingId) { // 正在編輯的這筆，用表單取代原卡片
      const slot = document.createElement("li"); // 清單裡只能放 li，所以用 li 包住表單
      slot.className = "todo-editor-slot"; // 讓 CSS 設定表單與卡片的間距
      slot.append(editor); // 把表單搬進這個位置，已輸入的內容會跟著一起移動
      list.append(slot); // 放在原卡片的位置
    } else { // 其他待辦照常顯示卡片
      list.append(createTodoCard(todo)); // 將卡片放到清單中
    }
  });
  const remaining = todos.filter(function (todo) { // 計算所有尚未完成的待辦
    return !todo.completed; // 只保留 completed 是 false 的資料
  }).length; // 用篩選後的陣列長度取得數量
  const count = activeFilter === "completed" ? todos.length - remaining : remaining; // 已完成分頁顯示完成數，其餘顯示剩餘數
  countText.textContent = count + (count === 1 ? " task" : " tasks") + (activeFilter === "completed" ? " completed" : " left"); // 根據數量處理單複數與說明文字
  const emptyMessages = { all: "目前沒有待辦事項，按上方 Add Task 新增第一筆。", progress: "目前沒有未完成的待辦事項。", completed: "目前沒有已完成的待辦事項。" }; // 準備各分頁的空狀態說明
  emptyText.textContent = emptyMessages[activeFilter]; // 顯示目前分頁對應的提示
  emptyText.hidden = visibleTodos.length > 0 || !editor.hidden; // 有資料或正在填寫表單時，不顯示空清單提示
  tabs.forEach(function (tab, index) { // 逐一更新三顆分頁按鈕
    const active = filters[index] === activeFilter; // 判斷這顆按鈕是否為目前分頁
    tab.classList.toggle("is-active", active); // 交給既有 CSS 顯示白字與底線
    tab.setAttribute("aria-pressed", String(active)); // 讓讀屏軟體知道目前的篩選狀態
  });
}

// ==================== 八、啟動畫面（一定要放最後面，所有東西都準備好才執行） ====================
editor.hidden = true; // 一開始只顯示新增入口，表單等點擊後才展開
addButton.hidden = false; // 確保新增入口一開始可以操作
showStorageMessage(loadedData.error); // 如果讀取儲存資料失敗，一開始就告知使用者
refreshDeadlineHints(); // 準備日期與時間的空白提示狀態
renderTodos(); // 依讀回的資料建立第一次的清單畫面
