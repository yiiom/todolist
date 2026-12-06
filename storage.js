"use strict"; // 使用較嚴格的 JavaScript 規則，幫助找出拼字與變數錯誤

const TODO_STORAGE_KEY = "todolist.tasks.v1"; // 用固定名稱，將這個網站的待辦資料存進瀏覽器

function isValidDate(value) { // 檢查日期是不是空白，或真正存在的日期
  if (value === "") { // 日期可以不填
    return true;
  }
  if (value.length !== 10) { // 正確格式一定是 10 個字，例如 "2026-02-28"
    return false;
  }
  const parts = value.split("-"); // "2026-02-30" 拆成 ["2026", "02", "30"]
  const year = Number(parts[0]); // 2026
  const month = Number(parts[1]); // 2
  const day = Number(parts[2]); // 30
  const date = new Date(year, month - 1, day); // 月份從 0 開始算，所以要 -1；2/30 會自動變成 3/2
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day; // 被自動改掉就代表日期不存在
}

function isValidTime(value) { // 檢查時間是不是空白，或 00:00 到 23:59
  if (value === "") { // 時間可以不填
    return true;
  }
  if (value.length !== 5) { // 正確格式一定是 5 個字，例如 "09:30"
    return false;
  }
  const parts = value.split(":"); // "09:30" 拆成 ["09", "30"]
  const hour = Number(parts[0]); // 9
  const minute = Number(parts[1]); // 30
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) { // 拆出來不是整數，例如 "ab:cd"
    return false;
  }
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59; // 檢查範圍
}

function isValidTodo(todo) { // 檢查從瀏覽器讀回來的一筆待辦是否具有正確欄位
  if (todo === null || typeof todo !== "object" || Array.isArray(todo)) { // 排除空值、文字與陣列
    return false; // 待辦必須是一個物件
  }
  const textFields = ["id", "title", "dueDate", "dueTime", "comment", "fileName"]; // 列出應該是文字的欄位
  for (const field of textFields) { // 逐一檢查每個文字欄位
    if (typeof todo[field] !== "string") { // 缺少欄位或資料型別錯誤，都不接受
      return false; // 避免錯誤資料讓畫面當掉
    }
  }
  if (todo.id === "" || todo.id.length > 100) { // 編號不能空白，也不能太長
    return false; // 不接受無效的編號
  }
  if (todo.title.trim() === "" || todo.title.length > 200 || todo.comment.length > 5000 || todo.fileName.length > 255) { // 限制標題、備註與檔名的長度
    return false; // 避免空白標題與異常的大量文字
  }
  if (typeof todo.completed !== "boolean" || typeof todo.important !== "boolean") { // 完成與星號狀態只能是 true 或 false
    return false; // 不接受錯誤的狀態資料
  }
  if (!isValidDate(todo.dueDate) || !isValidTime(todo.dueTime)) { // 日期或時間不正確
    return false; // 不接受不存在的日期或時間
  }
  return Number.isFinite(todo.createdAt) && todo.createdAt >= 0; // 建立時間必須是有效數字，供清單排序使用
}

function loadTodos() { // 從瀏覽器讀取待辦，並把讀取結果交給畫面程式
  try { // 瀏覽器可能禁止儲存，或儲存的 JSON 已損壞，所以要捕捉錯誤
    const savedText = localStorage.getItem(TODO_STORAGE_KEY); // 取得之前存下的文字資料
    if (savedText === null) { // 第一次開啟網站時，還沒有這個儲存項目
      return { todos: [], error: "" }; // 使用空清單開始，不把示範卡片當成真實資料
    }
    const savedTodos = JSON.parse(savedText); // 將 JSON 文字還原為 JavaScript 資料
    if (!Array.isArray(savedTodos) || !savedTodos.every(isValidTodo)) { // 確認整份資料是陣列，而且每筆都有效
      throw new Error("待辦資料格式不正確"); // 交由下面的 catch 統一顯示錯誤提示
    }
    return { todos: savedTodos, error: "" }; // 回傳成功讀取的待辦
  } catch (error) { // 捕捉無法讀取或資料損壞的情況
    return { todos: [], error: "無法讀取已儲存的待辦。本次仍可操作，但不會覆寫原資料；請先備份資料並檢查瀏覽器儲存設定。" }; // 保留原資料，避免用空清單覆蓋它
  }
}

function saveTodos(todos) { // 將目前所有待辦存成 JSON 文字
  try { // 儲存空間不足或瀏覽器禁止寫入時，會進入 catch
    localStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(todos)); // 儲存標題、狀態、日期、備註與檔名
    return ""; // 空字串代表沒有儲存錯誤
  } catch (error) { // 捕捉無法寫入 LocalStorage 的情況
    return "無法儲存到瀏覽器。變更目前仍顯示在畫面上，但重新整理後可能遺失；請檢查儲存空間與瀏覽器設定。"; // 明確提醒使用者資料尚未持久保存
  }
}
