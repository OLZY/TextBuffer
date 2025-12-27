// Create context menu on installation
chrome.runtime.onInstalled.addListener(function() {
    createContextMenu();
    
    // Initialize storage with default structure if not exists
    chrome.storage.local.get(['items'], function(result) {
        if (!result.items) {
            chrome.storage.local.set({
                items: {
                    steps: [],
                    result: [],
                    comments: [],
                    customTabs: []
                }
            });
        }
    });
});

// Create context menu
function createContextMenu() {
    // Remove existing menus first
    chrome.contextMenus.removeAll(function() {
        // Create parent context menu item
        chrome.contextMenus.create({
            id: "text-buffer",
            title: "TextBuffer",
            contexts: ["all"]
        });
        
        // Load items from storage and create submenus
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            
            // Get custom tab names
            const standardTabNames = items.standardTabNames || {};
            
            // Create standard tab submenus WITH EMOJIS
            createTabContextMenu('steps-menu', getTabDisplayName('steps', standardTabNames.steps), items.steps);
            createTabContextMenu('result-menu', getTabDisplayName('result', standardTabNames.result), items.result);
            createTabContextMenu('comments-menu', getTabDisplayName('comments', standardTabNames.comments), items.comments);
            
            // Create custom tab submenus
            if (items.customTabs && items.customTabs.length > 0) {
                items.customTabs.forEach(customTab => {
                    const tabItems = items[customTab.id] || [];
                    createTabContextMenu(`${customTab.id}-menu`, customTab.name, tabItems);
                });
            }
        });
    });
}

// Helper function to get tab display name with emoji
function getTabDisplayName(tabId, customName) {
    const emojis = {
        'steps': '✅',
        'result': '❇️', 
        'comments': '📖',
        'settings': '⚙️'
    };
    
    const defaultNames = {
        'steps': 'Шаги',
        'result': 'Ожидаемый результат',
        'comments': 'Комментарии',
        'settings': 'Настройки'
    };
    
    // Всегда показываем эмодзи в контекстном меню
    return emojis[tabId] + (customName || defaultNames[tabId]);
}

function getDefaultItems() {
    return {
        steps: [],
        result: [],
        comments: [],
        customTabs: []
    };
}

function createTabContextMenu(menuId, title, items) {
    // Create parent menu item for the tab
    chrome.contextMenus.create({
        id: menuId,
        parentId: "text-buffer",
        title: title,
        contexts: ["all"]
    });
    
    // Add recent items (max 20 - синхронизируем с ограничением в popup)
    if (items && items.length > 0) {
        items.slice(0, 20).forEach((item, index) => {
            const truncatedText = item.text.length > 30 ? item.text.substring(0, 30) + '...' : item.text;
            chrome.contextMenus.create({
                id: `${menuId}-${item.id}`,
                parentId: menuId,
                title: `${index + 1}. ${truncatedText}`,
                contexts: ["all"]
            });
        });
    } else {
        // Если нет записей, показываем сообщение
        chrome.contextMenus.create({
            id: `${menuId}-empty`,
            parentId: menuId,
            title: "Нет записей",
            contexts: ["all"],
            enabled: false
        });
    }
}

// Listen for context menu clicks
chrome.contextMenus.onClicked.addListener(function(info, tab) {
    const menuId = info.menuItemId;
    
    // Check if click is on a submenu item (excluding empty messages)
    if ((menuId.startsWith('steps-menu-') && menuId !== 'steps-menu-empty') ||
        (menuId.startsWith('result-menu-') && menuId !== 'result-menu-empty') ||
        (menuId.startsWith('comments-menu-') && menuId !== 'comments-menu-empty') ||
        (menuId.includes('-menu-') && !menuId.endsWith('-empty'))) {
        handleContextMenuItemClick(menuId, tab);
    }
});

function handleContextMenuItemClick(menuId, tab) {
    // Extract the item ID from menu ID
    const parts = menuId.split('-');
    const itemId = parts[parts.length - 1];
    
    // Get the item text from storage
    chrome.storage.local.get(['items'], function(result) {
        const items = result.items || getDefaultItems();
        
        // Find the item in any tab
        let itemText = '';
        for (const tabName in items) {
            if (Array.isArray(items[tabName])) {
                const foundItem = items[tabName].find(item => item.id == itemId);
                if (foundItem) {
                    itemText = foundItem.text;
                    break;
                }
            }
        }
        
        if (itemText) {
            // Use scripting API to insert text
            chrome.scripting.executeScript({
                target: { tabId: tab.id },
                function: insertTextIntoActiveElement,
                args: [itemText]
            }).then(() => {
                console.log('Text inserted successfully');
            }).catch(err => {
                console.error('Failed to insert text:', err);
            });
        }
    });
}

// Function to insert text into active element
function insertTextIntoActiveElement(text) {
    const activeElement = document.activeElement;
    
    if (!activeElement) return false;
    
    try {
        // For input and textarea elements
        if (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA') {
            const start = activeElement.selectionStart;
            const end = activeElement.selectionEnd;
            
            activeElement.value = activeElement.value.substring(0, start) + 
                                 text + 
                                 activeElement.value.substring(end);
            
            // Set cursor position after inserted text
            activeElement.selectionStart = activeElement.selectionEnd = start + text.length;
            
            // Trigger events
            activeElement.dispatchEvent(new Event('input', { bubbles: true }));
            activeElement.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
        } 
        // For contenteditable elements
        else if (activeElement.isContentEditable) {
            const selection = window.getSelection();
            if (selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                range.deleteContents();
                const textNode = document.createTextNode(text);
                range.insertNode(textNode);
                range.setStartAfter(textNode);
                range.setEndAfter(textNode);
                selection.removeAllRanges();
                selection.addRange(range);
                
                // Trigger input event
                activeElement.dispatchEvent(new Event('input', { bubbles: true }));
                return true;
            }
        }
    } catch (error) {
        console.error('Error inserting text:', error);
    }
    
    return false;
}

// Handle keyboard shortcut
chrome.commands.onCommand.addListener(function(command) {
    if (command === 'open-window') {
        // Open the extension popup
        chrome.action.openPopup();
    }
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.action === "updateContextMenu") {
        createContextMenu();
        sendResponse({success: true});
    }
    return true;
});

// Update context menu when storage changes
chrome.storage.onChanged.addListener(function(changes, namespace) {
    if (namespace === 'local' && changes.items) {
        createContextMenu();
    }
});