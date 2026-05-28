// DOM Elements
const workspaceRows = document.getElementById('workspace-rows');

const btnNextLine = document.getElementById('btn-next-line');
const btnBackspace = document.getElementById('btn-backspace');
const btnSpace = document.getElementById('btn-space');
const btnNewPage = document.getElementById('btn-new-page');
const btnCopyAll = document.getElementById('btn-copy-all');
const btnSample = document.getElementById('btn-sample');

const sampleData = [
  { lyric: "攔路雨偏似雪花", tone: "0243443" },
  { lyric: "飲泣的你凍嗎", tone: "333443" },
  { lyric: "這風裡我給你磨到有襟花", tone: "33343424333" }
];

// State Variables
let activeRow = null;
let copiedRowData = null; // { lyric: '...', tone: '...' }
let copiedCellData = null; // String
let copyMode = null; // 'ROW', 'CELL', or null

function updateBackspaceState() {
  if (!activeRow) {
    btnBackspace.disabled = true;
    return;
  }
  const toneInput = activeRow.querySelector('.tone-input');
  if (!toneInput) {
    btnBackspace.disabled = true;
    return;
  }
  const start = toneInput.selectionStart;
  const val = toneInput.value;
  btnBackspace.disabled = (val === '' || start === 0);
}

function showToast(message) {
  const existing = document.getElementById('app-toast');
  if (existing) {
    existing.remove();
  }
  
  const toast = document.createElement('div');
  toast.id = 'app-toast';
  toast.textContent = message;
  
  Object.assign(toast.style, {
    position: 'fixed',
    bottom: '80px',
    left: '50%',
    transform: 'translateX(-50%) translateY(20px)',
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    color: '#ffffff',
    padding: '10px 20px',
    borderRadius: '30px',
    fontSize: '0.875rem',
    fontWeight: '500',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    zIndex: '9999',
    opacity: '0',
    transition: 'opacity 0.2s ease, transform 0.2s ease',
    pointerEvents: 'none'
  });
  
  document.body.appendChild(toast);
  
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
  });
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(20px)';
    const onTransitionEnd = () => {
      toast.remove();
      toast.removeEventListener('transitionend', onTransitionEnd);
    };
    toast.addEventListener('transitionend', onTransitionEnd);
  }, 2000);
}

// 1. Row Creation and Height Matching
function createRow(lyricText = '', toneText = '') {
  const row = document.createElement('div');
  row.className = 'workspace-row';
  
  // Left: Lyrics cell
  const lyricsCell = document.createElement('div');
  lyricsCell.className = 'lyrics-cell';
  const lyricInput = document.createElement('textarea');
  lyricInput.className = 'row-textarea lyric-input';
  lyricInput.placeholder = '(歌詞)';
  lyricInput.rows = 1;
  lyricInput.value = lyricText;
  lyricInput.spellcheck = false;
  lyricsCell.appendChild(lyricInput);
  
  // Middle: Line number cell
  const lineNumberCell = document.createElement('div');
  lineNumberCell.className = 'line-number-cell';
  lineNumberCell.textContent = '1';
  
  // Right: Tones cell
  const tonesCell = document.createElement('div');
  tonesCell.className = 'tones-cell';
  const toneInput = document.createElement('textarea');
  toneInput.className = 'row-textarea tone-input';
  toneInput.placeholder = '02 420 34 2';
  toneInput.rows = 1;
  toneInput.value = toneText;
  toneInput.spellcheck = false;
  toneInput.setAttribute('inputmode', 'none'); // Prevent native mobile keyboard
  tonesCell.appendChild(toneInput);
  
  row.appendChild(lyricsCell);
  row.appendChild(lineNumberCell);
  row.appendChild(tonesCell);
  
  // Setup auto-height and focus events
  [lyricInput, toneInput].forEach(input => {
    input.addEventListener('focus', () => {
      setActiveRow(row);
      updateBackspaceState();
    });
    
    input.addEventListener('input', () => {
      adjustRowHeight(row);
      updateBackspaceState();
    });
    
    input.addEventListener('click', () => {
      setActiveRow(row);
      updateBackspaceState();
    });
  });
  
  toneInput.addEventListener('keyup', () => {
    updateBackspaceState();
  });
  
  // Split lyrics on paste
  lyricInput.addEventListener('paste', (e) => {
    e.preventDefault();
    const pasteText = (e.clipboardData || window.clipboardData).getData('text');
    handleLyricsPaste(row, pasteText);
  });
  
  // Key navigation and inputs
  lyricInput.addEventListener('keydown', (e) => {
    handleLyricsKeydown(row, e);
  });
  
  toneInput.addEventListener('keydown', (e) => {
    handleTonesKeydown(row, e);
  });

  // Context menu desktop right-click triggers
  lyricInput.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showContextMenu(e.pageX, e.pageY, lyricInput, row);
  });
  
  toneInput.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showContextMenu(e.pageX, e.pageY, toneInput, row);
  });

  // Context menu mobile long-press triggers
  setupLongPress(lyricInput, row);
  setupLongPress(toneInput, row);
  
  return row;
}

function setActiveRow(row) {
  if (activeRow === row) return;
  if (activeRow) {
    activeRow.classList.remove('active-row');
  }
  activeRow = row;
  activeRow.classList.add('active-row');
  updateBackspaceState();
}

function adjustRowHeight(row) {
  const lyricInput = row.querySelector('.lyric-input');
  const toneInput = row.querySelector('.tone-input');
  
  lyricInput.style.height = 'auto';
  toneInput.style.height = 'auto';
  
  // Calculate max scrollheight between inputs to stretch both cells equally
  const maxScrollHeight = Math.max(lyricInput.scrollHeight, toneInput.scrollHeight, 32);
  
  lyricInput.style.height = `${maxScrollHeight}px`;
  toneInput.style.height = `${maxScrollHeight}px`;
}

function updateAllLineNumbers() {
  const rows = workspaceRows.querySelectorAll('.workspace-row');
  rows.forEach((row, index) => {
    const numCell = row.querySelector('.line-number-cell');
    if (numCell) {
      numCell.textContent = index + 1;
    }
  });
}

function scrollRowIntoView(row) {
  const workspace = document.getElementById('workspace');
  const rowTop = row.offsetTop;
  const rowHeight = row.offsetHeight;
  const workspaceHeight = workspace.clientHeight;
  const padding = 16;
  
  if (rowTop < workspace.scrollTop + padding) {
    workspace.scrollTop = Math.max(0, rowTop - padding);
  } else if (rowTop + rowHeight > workspace.scrollTop + workspaceHeight - padding) {
    workspace.scrollTop = rowTop + rowHeight - workspaceHeight + padding;
  }
}

// 2. Paste Handling Logic
function handleLyricsPaste(startRow, pasteText) {
  const lines = pasteText.split(/\r?\n/);
  if (lines.length === 0) return;
  
  let currentRow = startRow;
  const lyricInput = currentRow.querySelector('.lyric-input');
  
  const start = lyricInput.selectionStart;
  const end = lyricInput.selectionEnd;
  const val = lyricInput.value;
  
  lyricInput.value = val.substring(0, start) + lines[0] + val.substring(end);
  adjustRowHeight(currentRow);
  
  let nextRow = currentRow.nextElementSibling;
  
  for (let i = 1; i < lines.length; i++) {
    if (nextRow && nextRow.classList.contains('workspace-row')) {
      const nextLyricInput = nextRow.querySelector('.lyric-input');
      nextLyricInput.value = lines[i];
      adjustRowHeight(nextRow);
      currentRow = nextRow;
      nextRow = currentRow.nextElementSibling;
    } else {
      const newRow = createRow(lines[i], '');
      workspaceRows.appendChild(newRow);
      adjustRowHeight(newRow);
      currentRow = newRow;
      nextRow = null;
    }
  }
  
  updateAllLineNumbers();
  
  // Restore focus to original paste cell
  lyricInput.focus();
}

// 3. Keyboard Input Actions
function insertToneChar(char) {
  if (!activeRow) return;
  const toneInput = activeRow.querySelector('.tone-input');
  if (!toneInput) return;
  
  const start = toneInput.selectionStart;
  const end = toneInput.selectionEnd;
  const val = toneInput.value;
  
  // Directly insert character (no auto spacing)
  toneInput.value = val.substring(0, start) + char + val.substring(end);
  const newPos = start + 1;
  toneInput.setSelectionRange(newPos, newPos);
  
  adjustRowHeight(activeRow);
  toneInput.focus();
  scrollRowIntoView(activeRow);
  updateBackspaceState();
}

function handleBackspace() {
  if (!activeRow) return;
  const toneInput = activeRow.querySelector('.tone-input');
  if (!toneInput) return;
  
  const start = toneInput.selectionStart;
  const end = toneInput.selectionEnd;
  const val = toneInput.value;
  
  if (start !== end) {
    toneInput.value = val.substring(0, start) + val.substring(end);
    toneInput.setSelectionRange(start, start);
  } else if (start > 0) {
    // Delete exactly 1 character
    toneInput.value = val.substring(0, start - 1) + val.substring(start);
    toneInput.setSelectionRange(start - 1, start - 1);
  } else if (toneInput.value === '') {
    // Focus previous row only if the current row's field is entirely empty
    const prevRow = activeRow.previousElementSibling;
    if (prevRow && prevRow.classList.contains('workspace-row')) {
      const prevTones = prevRow.querySelector('.tone-input');
      if (prevTones) {
        setActiveRow(prevRow);
        prevTones.focus();
        prevTones.setSelectionRange(prevTones.value.length, prevTones.value.length);
        scrollRowIntoView(prevRow);
      }
    }
  }
  
  adjustRowHeight(activeRow);
  toneInput.focus();
  updateBackspaceState();
}

function handleSpace() {
  if (!activeRow) return;
  const toneInput = activeRow.querySelector('.tone-input');
  if (!toneInput) return;
  
  const start = toneInput.selectionStart;
  const end = toneInput.selectionEnd;
  const val = toneInput.value;
  
  toneInput.value = val.substring(0, start) + ' ' + val.substring(end);
  toneInput.setSelectionRange(start + 1, start + 1);
  adjustRowHeight(activeRow);
  toneInput.focus();
  updateBackspaceState();
}

function handleNextLine() {
  if (!activeRow) return;
  
  let nextRow = activeRow.nextElementSibling;
  
  if (!nextRow || !nextRow.classList.contains('workspace-row')) {
    nextRow = createRow('', '');
    workspaceRows.appendChild(nextRow);
    adjustRowHeight(nextRow);
    updateAllLineNumbers();
  }
  
  const nextTones = nextRow.querySelector('.tone-input');
  if (nextTones) {
    setActiveRow(nextRow);
    nextTones.focus();
    nextTones.setSelectionRange(0, 0);
    scrollRowIntoView(nextRow);
  }
  updateBackspaceState();
}

// 5. Navigation Event Bindings
function handleLyricsKeydown(row, e) {
  const lyricInput = row.querySelector('.lyric-input');
  
  if (e.key === 'Enter') {
    e.preventDefault();
    let nextRow = row.nextElementSibling;
    if (!nextRow || !nextRow.classList.contains('workspace-row')) {
      nextRow = createRow('', '');
      workspaceRows.appendChild(nextRow);
      adjustRowHeight(nextRow);
      updateAllLineNumbers();
    }
    const nextLyrics = nextRow.querySelector('.lyric-input');
    if (nextLyrics) {
      setActiveRow(nextRow);
      nextLyrics.focus();
      scrollRowIntoView(nextRow);
    }
  } else if (e.key === 'ArrowUp') {
    const prevRow = row.previousElementSibling;
    if (prevRow && prevRow.classList.contains('workspace-row')) {
      e.preventDefault();
      const prevLyrics = prevRow.querySelector('.lyric-input');
      if (prevLyrics) {
        setActiveRow(prevRow);
        prevLyrics.focus();
        scrollRowIntoView(prevRow);
      }
    }
  } else if (e.key === 'ArrowDown') {
    const nextRow = row.nextElementSibling;
    if (nextRow && nextRow.classList.contains('workspace-row')) {
      e.preventDefault();
      const nextLyrics = nextRow.querySelector('.lyric-input');
      if (nextLyrics) {
        setActiveRow(nextRow);
        nextLyrics.focus();
        scrollRowIntoView(nextRow);
      }
    }
  }
}

function handleTonesKeydown(row, e) {
  const toneInput = row.querySelector('.tone-input');
  
  if (['3', '4', '2', '0'].includes(e.key)) {
    e.preventDefault();
    insertToneChar(e.key);
  } else if (e.key === 'Backspace') {
    if (toneInput.selectionStart === 0 && toneInput.selectionEnd === 0) {
      e.preventDefault();
      handleBackspace();
    }
  } else if (e.key === ' ') {
    e.preventDefault();
    handleSpace();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    handleNextLine();
  } else if (e.key === 'ArrowUp') {
    const prevRow = row.previousElementSibling;
    if (prevRow && prevRow.classList.contains('workspace-row')) {
      e.preventDefault();
      const prevTones = prevRow.querySelector('.tone-input');
      if (prevTones) {
        setActiveRow(prevRow);
        prevTones.focus();
        scrollRowIntoView(prevRow);
      }
    }
  } else if (e.key === 'ArrowDown') {
    const nextRow = row.nextElementSibling;
    if (nextRow && nextRow.classList.contains('workspace-row')) {
      e.preventDefault();
      const nextTones = nextRow.querySelector('.tone-input');
      if (nextTones) {
        setActiveRow(nextRow);
        nextTones.focus();
        scrollRowIntoView(nextRow);
      }
    }
  }
}

// 6. Custom Keypad Bindings
document.querySelectorAll('.keypad-btn[data-val]').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const val = btn.getAttribute('data-val');
    insertToneChar(val);
  });
});

btnNextLine.addEventListener('click', (e) => {
  e.preventDefault();
  handleNextLine();
});

btnBackspace.addEventListener('click', (e) => {
  e.preventDefault();
  handleBackspace();
});

btnSpace.addEventListener('click', (e) => {
  e.preventDefault();
  handleSpace();
});

function resetWorkspaceToSingleEmptyRow() {
  workspaceRows.innerHTML = '';
  const row = createRow('', '');
  workspaceRows.appendChild(row);
  adjustRowHeight(row);
  updateAllLineNumbers();
  setActiveRow(row);
  const tones = row.querySelector('.tone-input');
  if (tones) tones.focus();
}

btnNewPage.addEventListener('click', (e) => {
  e.preventDefault();
  if (isWorkspaceEmpty()) {
    resetWorkspaceToSingleEmptyRow();
  } else {
    if (confirm("確定要清除所有內容並清空全頁嗎？")) {
      resetWorkspaceToSingleEmptyRow();
    }
  }
});

btnCopyAll.addEventListener('click', (e) => {
  e.preventDefault();
  const exportedText = Array.from(workspaceRows.querySelectorAll('.workspace-row'))
    .map((row, index) => {
      const lyric = (row.querySelector('.lyric-input')?.value || '').trim();
      const tone = (row.querySelector('.tone-input')?.value || '').trim();
      const content = [lyric, tone].filter(Boolean).join(' ');
      return `Line ${index + 1}: ${content}`;
    })
    .join('\n');
    
  navigator.clipboard.writeText(exportedText)
    .then(() => {
      showToast("已複製全部內容");
      
      const origHTML = btnCopyAll.innerHTML;
      btnCopyAll.innerHTML = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
        <span class="btn-text" style="color: #16a34a;">已複製</span>
      `;
      setTimeout(() => {
        btnCopyAll.innerHTML = origHTML;
      }, 1500);
    })
    .catch(err => {
      console.error('Failed to copy: ', err);
      alert('複製失敗，請手動複製。');
    });
});

function isWorkspaceEmpty() {
  const rows = workspaceRows.querySelectorAll('.workspace-row');
  for (let row of rows) {
    const lyricVal = row.querySelector('.lyric-input')?.value || '';
    const toneVal = row.querySelector('.tone-input')?.value || '';
    if (lyricVal.trim() !== '' || toneVal.trim() !== '') {
      return false;
    }
  }
  return true;
}

function loadSampleData() {
  workspaceRows.innerHTML = '';
  sampleData.forEach(item => {
    const row = createRow(item.lyric, item.tone);
    workspaceRows.appendChild(row);
    adjustRowHeight(row);
  });
  updateAllLineNumbers();
  
  const firstRow = workspaceRows.querySelector('.workspace-row');
  if (firstRow) {
    setActiveRow(firstRow);
    const tones = firstRow.querySelector('.tone-input');
    if (tones) tones.focus();
  }
}

btnSample.addEventListener('click', (e) => {
  e.preventDefault();
  if (isWorkspaceEmpty()) {
    loadSampleData();
  } else {
    if (confirm("確定要清除現有內容並載入範例歌詞嗎？")) {
      loadSampleData();
    }
  }
});

// 6. Custom Context Menu Controller
const contextMenu = document.getElementById('context-menu');
let contextMenuTargetInput = null;
let contextMenuTargetRow = null;

function showContextMenu(pageX, pageY, input, row) {
  contextMenuTargetInput = input;
  contextMenuTargetRow = row;
  setActiveRow(row);
  
  // Dynamic Paste Options rendering
  const pasteCellBtn = contextMenu.querySelector('[data-action="paste-cell"]');
  const pasteAboveBtn = contextMenu.querySelector('[data-action="paste-above"]');
  const pasteBelowBtn = contextMenu.querySelector('[data-action="paste-below"]');
  
  if (copyMode === 'ROW') {
    if (pasteCellBtn) pasteCellBtn.style.display = 'none';
    if (pasteAboveBtn) pasteAboveBtn.style.display = 'flex';
    if (pasteBelowBtn) pasteBelowBtn.style.display = 'flex';
  } else if (copyMode === 'CELL') {
    if (pasteCellBtn) pasteCellBtn.style.display = 'flex';
    if (pasteAboveBtn) pasteAboveBtn.style.display = 'none';
    if (pasteBelowBtn) pasteBelowBtn.style.display = 'none';
  } else {
    if (pasteCellBtn) pasteCellBtn.style.display = 'none';
    if (pasteAboveBtn) pasteAboveBtn.style.display = 'none';
    if (pasteBelowBtn) pasteBelowBtn.style.display = 'none';
  }
  
  // Temporarily display block to measure offsetWidth and offsetHeight
  contextMenu.style.display = 'flex';
  
  const menuWidth = contextMenu.offsetWidth;
  const menuHeight = contextMenu.offsetHeight;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  
  let x = pageX;
  let y = pageY;
  
  // Screen edge boundary checks
  if (x + menuWidth > viewportWidth) {
    x = Math.max(0, viewportWidth - menuWidth - 8);
  }
  if (y + menuHeight > viewportHeight) {
    y = Math.max(0, viewportHeight - menuHeight - 8);
  }
  
  contextMenu.style.left = `${x}px`;
  contextMenu.style.top = `${y}px`;
}

function dismissContextMenu() {
  contextMenu.style.display = 'none';
}

// Close menu when clicking outside
document.addEventListener('click', (e) => {
  if (contextMenu.style.display !== 'none' && !contextMenu.contains(e.target)) {
    dismissContextMenu();
  }
});

// Mobile long-press timer setup
function setupLongPress(input, row) {
  let pressTimer = null;
  let startX = 0;
  let startY = 0;
  const moveThreshold = 10; // Cancel press if drag exceeds 10px
  
  input.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) return;
    const touch = e.touches[0];
    startX = touch.pageX;
    startY = touch.pageY;
    
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      e.preventDefault(); // Block default selection magnifier
      if (navigator.vibrate) navigator.vibrate(15);
      showContextMenu(touch.pageX, touch.pageY, input, row);
    }, 500); // 500ms trigger hold
  }, { passive: false });
  
  input.addEventListener('touchmove', (e) => {
    const touch = e.touches[0];
    if (Math.abs(touch.pageX - startX) > moveThreshold || 
        Math.abs(touch.pageY - startY) > moveThreshold) {
      clearTimeout(pressTimer);
    }
  });
  
  input.addEventListener('touchend', () => {
    clearTimeout(pressTimer);
  });
  
  input.addEventListener('touchcancel', () => {
    clearTimeout(pressTimer);
  });
}

// 7. Context Menu Actions Router
contextMenu.querySelectorAll('.context-menu-item').forEach(button => {
  button.addEventListener('click', (e) => {
    e.preventDefault();
    const action = button.getAttribute('data-action');
    executeContextMenuAction(action);
  });
});

function executeContextMenuAction(action) {
  if (!contextMenuTargetInput || !contextMenuTargetRow) return;
  
  switch (action) {
    case 'clear-cell':
      contextMenuTargetInput.value = '';
      adjustRowHeight(contextMenuTargetRow);
      contextMenuTargetInput.focus();
      dismissContextMenu();
      updateBackspaceState();
      break;
      
    case 'copy-cell':
      const cellVal = contextMenuTargetInput.value;
      copiedCellData = cellVal;
      copiedRowData = null;
      copyMode = 'CELL';
      
      navigator.clipboard.writeText(cellVal).then(() => {
        dismissContextMenu();
      });
      break;
      
    case 'paste-cell':
      if (copiedCellData !== null) {
        const input = contextMenuTargetInput;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const val = input.value;
        
        input.value = val.substring(0, start) + copiedCellData + val.substring(end);
        const newPos = start + copiedCellData.length;
        input.setSelectionRange(newPos, newPos);
        
        adjustRowHeight(contextMenuTargetRow);
        input.focus();
        dismissContextMenu();
        updateBackspaceState();
      }
      break;
      
    case 'copy-row':
      const lyricVal = contextMenuTargetRow.querySelector('.lyric-input').value;
      const toneVal = contextMenuTargetRow.querySelector('.tone-input').value;
      copiedRowData = { lyric: lyricVal, tone: toneVal };
      copiedCellData = null;
      copyMode = 'ROW';
      
      let text = '';
      if (lyricVal.trim() && toneVal.trim()) {
        text = `${lyricVal.trim()} [${toneVal.trim()}]`;
      } else {
        text = lyricVal.trim() || toneVal.trim();
      }
      navigator.clipboard.writeText(text).then(() => {
        dismissContextMenu();
      });
      break;
      
    case 'paste-above':
      if (copiedRowData) {
        const newRowAbove = createRow(copiedRowData.lyric, copiedRowData.tone);
        workspaceRows.insertBefore(newRowAbove, contextMenuTargetRow);
        adjustRowHeight(newRowAbove);
        updateAllLineNumbers();
        
        setActiveRow(newRowAbove);
        newRowAbove.querySelector('.lyric-input').focus();
        dismissContextMenu();
        scrollRowIntoView(newRowAbove);
      }
      break;
      
    case 'paste-below':
      if (copiedRowData) {
        const newRowBelow = createRow(copiedRowData.lyric, copiedRowData.tone);
        const nextSibling = contextMenuTargetRow.nextElementSibling;
        if (nextSibling) {
          workspaceRows.insertBefore(newRowBelow, nextSibling);
        } else {
          workspaceRows.appendChild(newRowBelow);
        }
        adjustRowHeight(newRowBelow);
        updateAllLineNumbers();
        
        setActiveRow(newRowBelow);
        newRowBelow.querySelector('.lyric-input').focus();
        dismissContextMenu();
        scrollRowIntoView(newRowBelow);
      }
      break;
      
    case 'delete-row':
      const rows = workspaceRows.querySelectorAll('.workspace-row');
      if (rows.length <= 1) {
        // Clear if last remaining row
        contextMenuTargetRow.querySelector('.lyric-input').value = '';
        contextMenuTargetRow.querySelector('.tone-input').value = '';
        adjustRowHeight(contextMenuTargetRow);
        contextMenuTargetRow.querySelector('.lyric-input').focus();
        dismissContextMenu();
        updateBackspaceState();
        break;
      }
      
      let nextFocus = contextMenuTargetRow.nextElementSibling;
      if (!nextFocus || !nextFocus.classList.contains('workspace-row')) {
        nextFocus = contextMenuTargetRow.previousElementSibling;
      }
      
      contextMenuTargetRow.remove();
      updateAllLineNumbers();
      
      if (nextFocus) {
        setActiveRow(nextFocus);
        const focusInput = nextFocus.querySelector('.lyric-input');
        if (focusInput) focusInput.focus();
      }
      dismissContextMenu();
      updateBackspaceState();
      break;
      
    case 'insert-above':
      const newRowAbove = createRow('', '');
      workspaceRows.insertBefore(newRowAbove, contextMenuTargetRow);
      adjustRowHeight(newRowAbove);
      updateAllLineNumbers();
      
      setActiveRow(newRowAbove);
      newRowAbove.querySelector('.lyric-input').focus();
      dismissContextMenu();
      scrollRowIntoView(newRowAbove);
      break;
      
    case 'insert-below':
      const newRowBelow = createRow('', '');
      const nextSibling = contextMenuTargetRow.nextElementSibling;
      if (nextSibling) {
        workspaceRows.insertBefore(newRowBelow, nextSibling);
      } else {
        workspaceRows.appendChild(newRowBelow);
      }
      adjustRowHeight(newRowBelow);
      updateAllLineNumbers();
      
      setActiveRow(newRowBelow);
      newRowBelow.querySelector('.lyric-input').focus();
      dismissContextMenu();
      scrollRowIntoView(newRowBelow);
      break;
  }
}

// Initial Setup
window.addEventListener('DOMContentLoaded', () => {
  workspaceRows.innerHTML = '';
  const row = createRow('', '');
  workspaceRows.appendChild(row);
  adjustRowHeight(row);
  updateAllLineNumbers();
  setActiveRow(row);
  
  const tones = row.querySelector('.tone-input');
  if (tones) tones.focus();
  
  document.addEventListener('selectionchange', updateBackspaceState);
  updateBackspaceState();
});
