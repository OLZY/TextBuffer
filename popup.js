document.addEventListener('DOMContentLoaded', function() {
    // Elements
    const modalOverlay = document.querySelector('.modal-overlay');
    const closeModalBtn = document.getElementById('closeModal');
    const addItemBtn = document.getElementById('addItemBtn');
    const newItemText = document.getElementById('newItemText');
    const copyAlert = document.getElementById('copyAlert');
    const mainTabs = document.getElementById('mainTabs');
    const customTabsContainer = document.getElementById('customTabsContainer');
    const standardTabsContainer = document.getElementById('standardTabsContainer');
    const addTabBtn = document.getElementById('addTabBtn');
    const importBtn = document.getElementById('importBtn');
    const exportBtn = document.getElementById('exportBtn');
    const fileInput = document.getElementById('fileInput');
    const tabCounter = document.getElementById('tabCounter');
    const maxTabsAlert = document.getElementById('maxTabsAlert');
    
    // Current active tab
    let currentTab = 'steps';
    let customTabs = [];
    let draggedItem = null;
    let draggedTab = null;

    // Constants
    const MAX_ITEMS_PER_TAB = 20;
    const MAX_TEXT_LENGTH = 500;        // Максимум символов для текста записи
    const MAX_TAB_NAME_LENGTH = 50;     // Максимум символов для названия вкладки

    // Standard tabs configuration
    const standardTabs = [
        { id: 'steps', name: 'Шаги', icon: '✅', editable: true },
        { id: 'result', name: 'Ожидаемый результат', icon: '❇️', editable: true },
        { id: 'comments', name: 'Комментарии', icon: '📖', editable: true },
        { id: 'settings', name: 'Настройки', icon: '⚙️', editable: false }
    ];

    // Initialize
    loadCustomTabs();
    loadItems();
    setupEventListeners();
    updateTabCounter();
    
    function setupEventListeners() {
        closeModalBtn.addEventListener('click', () => window.close());
        addItemBtn.addEventListener('click', addNewItem);
        
        newItemText.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                addNewItem();
            }
        });
        
        // Ограничение длины текста записи и авто-высота
        newItemText.addEventListener('input', function() {
            // Проверяем длину текста
            if (this.value.length > MAX_TEXT_LENGTH) {
                this.value = this.value.substring(0, MAX_TEXT_LENGTH);
                showAlert(`Максимум ${MAX_TEXT_LENGTH} символов!`, 'warning');
            }
            
            this.style.height = 'auto';
            this.style.height = Math.min(this.scrollHeight, 100) + 'px';
            updateTextCounter();
        });
        
        // Tab switching
        mainTabs.addEventListener('click', function(e) {
            const tabButton = e.target.closest('.nav-link');
            if (tabButton) {
                const tabName = tabButton.getAttribute('data-tab');
                switchTab(tabName);
            }
        });
        
        // Custom tab management
        addTabBtn.addEventListener('click', addCustomTab);
        importBtn.addEventListener('click', () => fileInput.click());
        exportBtn.addEventListener('click', exportData);
        fileInput.addEventListener('change', importData);
        
        // Скрываем footer в настройках
        document.addEventListener('click', function(e) {
            const tabButton = e.target.closest('.nav-link');
            if (tabButton && tabButton.getAttribute('data-tab') === 'settings') {
                document.querySelector('.modal-footer').style.display = 'none';
            } else if (tabButton) {
                document.querySelector('.modal-footer').style.display = 'flex';
            }
        });
        
        // Создаем счетчик символов для текста
        const textCounter = document.createElement('div');
        textCounter.id = 'textCounter';
        textCounter.style.cssText = 'font-size: 11px; color: #6c757d; text-align: right; margin-top: 5px;';
        newItemText.parentNode.parentNode.appendChild(textCounter);
        updateTextCounter();
        
        setTimeout(() => newItemText.focus(), 100);
    }
    
    function updateTextCounter() {
        const textCounter = document.getElementById('textCounter');
        if (textCounter) {
            const length = newItemText.value.length;
            textCounter.textContent = `${length}/${MAX_TEXT_LENGTH}`;
            textCounter.style.color = length > MAX_TEXT_LENGTH * 0.9 ? '#dc3545' : '#6c757d';
        }
    }
    
    function switchTab(tabName) {
        // Remove active class from all tabs and panes
        document.querySelectorAll('.nav-link').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));
        
        // Add active class to current tab and pane
        const activeTabButton = document.querySelector(`[data-tab="${tabName}"]`);
        const activeTabPane = document.getElementById(`${tabName}-pane`);
        
        if (activeTabButton && activeTabPane) {
            activeTabButton.classList.add('active');
            activeTabPane.classList.add('active');
            currentTab = tabName;
            
            if (tabName !== 'settings') {
                renderItems(tabName);
            }
        }
    }
    
    function addNewItem() {
        const text = newItemText.value.trim();
        if (text === '') return;
        
        // Проверяем длину текста
        if (text.length > MAX_TEXT_LENGTH) {
            showAlert(`Текст слишком длинный! Максимум ${MAX_TEXT_LENGTH} символов.`, 'warning');
            return;
        }
        
        // Проверяем количество записей в текущей вкладке
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            const currentTabItems = items[currentTab] || [];
            
            if (currentTabItems.length >= MAX_ITEMS_PER_TAB) {
                showAlert(`Максимум ${MAX_ITEMS_PER_TAB} записей на вкладку! Удалите старые записи чтобы добавить новые.`, 'warning');
                return;
            }
            
            saveItem(currentTab, text);
            newItemText.value = '';
            newItemText.style.height = 'auto';
            newItemText.focus();
            updateTextCounter();
        });
    }
    
    function saveItem(tab, text) {
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            
            if (!items[tab]) items[tab] = [];
            
            items[tab].unshift({
                id: Date.now() + Math.random(),
                text: text,
                timestamp: new Date().toISOString()
            });
            
            // Ограничиваем количество записей до MAX_ITEMS_PER_TAB
            if (items[tab].length > MAX_ITEMS_PER_TAB) {
                items[tab] = items[tab].slice(0, MAX_ITEMS_PER_TAB);
            }
            
            chrome.storage.local.set({items: items}, function() {
                renderItems(tab);
                chrome.runtime.sendMessage({action: "updateContextMenu"});
            });
        });
    }
    
    function loadItems() {
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            Object.keys(items).forEach(tab => {
                if (tab !== 'customTabs' && tab !== 'standardTabNames') {
                    renderItems(tab, items[tab]);
                }
            });
        });
    }
    
    function renderItems(tab, itemsArray) {
        let container = document.getElementById(`${tab}Container`);
        if (!container) return;
        
        if (!itemsArray) {
            chrome.storage.local.get(['items'], function(result) {
                const allItems = result.items || getDefaultItems();
                renderItems(tab, allItems[tab] || []);
            });
            return;
        }
        
        container.innerHTML = '';
        
        if (itemsArray.length === 0) {
            const emptyMessage = document.createElement('div');
            emptyMessage.className = 'text-muted text-center';
            emptyMessage.textContent = 'Пока нет записей';
            emptyMessage.style.padding = '20px';
            container.appendChild(emptyMessage);
            return;
        }
        
        // Показываем счетчик записей
        const counterElement = document.createElement('div');
        counterElement.className = 'items-counter';
        counterElement.style.cssText = 'font-size: 12px; color: #6c757d; margin-bottom: 10px; padding: 5px 10px; background: #f8f9fa; border-radius: 4px;';
        counterElement.textContent = `Записей: ${itemsArray.length}/${MAX_ITEMS_PER_TAB}`;
        container.appendChild(counterElement);
        
        itemsArray.forEach((item, index) => {
            const itemElement = createItemElement(item, tab);
            container.appendChild(itemElement);
        });
        
        makeItemsSortable(container, tab);
    }
    
    function createItemElement(item, tab) {
        const itemElement = document.createElement('div');
        itemElement.className = 'item';
        itemElement.setAttribute('data-id', item.id);
        itemElement.draggable = true;
        
        const dragHandle = document.createElement('span');
        dragHandle.className = 'drag-handle';
        dragHandle.innerHTML = '⋮⋮';
        dragHandle.setAttribute('aria-label', 'Переместить');
        
        const textElement = document.createElement('div');
        textElement.className = 'item-text';
        textElement.textContent = item.text;
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.innerHTML = '&times;';
        deleteBtn.setAttribute('aria-label', 'Удалить');
        
        itemElement.appendChild(dragHandle);
        itemElement.appendChild(textElement);
        itemElement.appendChild(deleteBtn);
        
        itemElement.addEventListener('click', function(e) {
            if (e.target !== deleteBtn && e.target !== dragHandle) {
                copyToClipboard(item.text);
            }
        });
        
        deleteBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            deleteItem(tab, item.id);
        });
        
        return itemElement;
    }
    
    function makeItemsSortable(container, tab) {
        const items = container.querySelectorAll('.item');
        
        items.forEach(item => {
            item.addEventListener('dragstart', function(e) {
                draggedItem = this;
                this.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
            });
            
            item.addEventListener('dragend', function() {
                this.classList.remove('dragging');
                draggedItem = null;
                saveItemsOrder(tab, container);
            });
            
            item.addEventListener('dragover', function(e) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
            });
            
            item.addEventListener('drop', function(e) {
                e.preventDefault();
                if (draggedItem && draggedItem !== this) {
                    const allItems = Array.from(container.querySelectorAll('.item'));
                    const thisIndex = allItems.indexOf(this);
                    const draggedIndex = allItems.indexOf(draggedItem);
                    
                    if (draggedIndex < thisIndex) {
                        container.insertBefore(draggedItem, this.nextSibling);
                    } else {
                        container.insertBefore(draggedItem, this);
                    }
                }
            });
        });
    }
    
    function saveItemsOrder(tab, container) {
        const items = Array.from(container.querySelectorAll('.item'));
        const itemIds = items.map(item => item.getAttribute('data-id'));
        
        chrome.storage.local.get(['items'], function(result) {
            const itemsData = result.items || getDefaultItems();
            const tabItems = itemsData[tab] || [];
            
            // Reorder items based on DOM order
            const orderedItems = itemIds.map(id => 
                tabItems.find(item => item.id == id)
            ).filter(item => item);
            
            itemsData[tab] = orderedItems;
            chrome.storage.local.set({items: itemsData});
        });
    }
    
    function deleteItem(tab, id) {
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            if (items[tab]) {
                items[tab] = items[tab].filter(item => item.id !== id);
                chrome.storage.local.set({items: items}, function() {
                    renderItems(tab);
                    chrome.runtime.sendMessage({action: "updateContextMenu"});
                });
            }
        });
    }
    
    function loadCustomTabs() {
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            customTabs = items.customTabs || [];
            
            // Загружаем сохраненные названия стандартных вкладок
            const savedStandardNames = items.standardTabNames || {};
            standardTabs.forEach(tab => {
                if (savedStandardNames[tab.id]) {
                    tab.name = savedStandardNames[tab.id];
                }
            });
            
            renderStandardTabs();
            renderCustomTabs();
            updateMainTabs();
            updateTabsScroll();
        });
    }
    
    function renderStandardTabs() {
        standardTabsContainer.innerHTML = '';
        
        standardTabs.forEach(tab => {
            if (tab.editable) {
                const tabItem = document.createElement('div');
                tabItem.className = 'standard-tab-item';
                
                const nameInput = document.createElement('input');
                nameInput.type = 'text';
                nameInput.className = 'form-control form-control-sm';
                nameInput.value = tab.name;
                nameInput.placeholder = 'Название вкладки';
                nameInput.maxLength = MAX_TAB_NAME_LENGTH;
                
                // Счетчик символов для названия вкладки
                const counter = document.createElement('div');
                counter.style.cssText = 'font-size: 10px; color: #6c757d; margin-top: 2px; margin-right: 10px;';
                counter.textContent = `${tab.name.length}/${MAX_TAB_NAME_LENGTH}`;
                
                nameInput.addEventListener('input', function() {
                    if (this.value.length > MAX_TAB_NAME_LENGTH) {
                        this.value = this.value.substring(0, MAX_TAB_NAME_LENGTH);
                        showAlert(`Максимум ${MAX_TAB_NAME_LENGTH} символов для названия вкладки!`, 'warning');
                    }
                    counter.textContent = `${this.value.length}/${MAX_TAB_NAME_LENGTH}`;
                    counter.style.color = this.value.length > MAX_TAB_NAME_LENGTH * 0.9 ? '#dc3545' : '#6c757d';
                });
                
                nameInput.addEventListener('change', () => updateStandardTabName(tab.id, nameInput.value));
                
                tabItem.appendChild(nameInput);
                tabItem.appendChild(counter);
                standardTabsContainer.appendChild(tabItem);
            }
        });
    }
    
    function updateStandardTabName(tabId, newName) {
        if (!newName.trim()) return;
        
        // Проверяем длину названия
        if (newName.length > MAX_TAB_NAME_LENGTH) {
            showAlert(`Название вкладки слишком длинное! Максимум ${MAX_TAB_NAME_LENGTH} символов.`, 'warning');
            return;
        }
        
        // Обновляем в конфигурации
        const tab = standardTabs.find(t => t.id === tabId);
        if (tab) {
            tab.name = newName;
        }
        
        // Сохраняем в storage
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            items.standardTabNames = items.standardTabNames || {};
            items.standardTabNames[tabId] = newName;
            chrome.storage.local.set({items: items}, function() {
                updateMainTabs();
                chrome.runtime.sendMessage({action: "updateContextMenu"});
            });
        });
    }
    
    function updateMainTabs() {
        // Обновляем стандартные вкладки
        standardTabs.forEach(tab => {
            const tabButton = mainTabs.querySelector(`[data-tab="${tab.id}"]`);
            if (tabButton) {
                // Убираем эмодзи если название было изменено
                const savedName = tab.name;
                const originalName = getOriginalTabName(tab.id);
                if (savedName !== originalName) {
                    tabButton.textContent = savedName;
                } else {
                    tabButton.textContent = tab.icon + savedName;
                }
            }
        });
    }
    
    function getOriginalTabName(tabId) {
        const originals = {
            'steps': 'Шаги',
            'result': 'Ожидаемый результат', 
            'comments': 'Комментарии',
            'settings': 'Настройки'
        };
        return originals[tabId];
    }
    
    function renderCustomTabs() {
        // Clear existing custom tabs (except standard ones)
        const existingCustomTabs = mainTabs.querySelectorAll('.nav-item[data-custom="true"]');
        existingCustomTabs.forEach(tab => tab.remove());
        
        customTabsContainer.innerHTML = '';
        
        customTabs.forEach((tab, index) => {
            addCustomTabToUI(tab, index);
        });
        
        makeTabsSortable();
        updateTabCounter();
        updateTabsScroll();
    }
    
    function addCustomTabToUI(tab, index) {
        // Add to main tabs
        const tabElement = document.createElement('li');
        tabElement.className = 'nav-item';
        tabElement.setAttribute('data-tab-id', tab.id);
        tabElement.setAttribute('data-custom', 'true');
        tabElement.draggable = true;
        
        const tabButton = document.createElement('button');
        tabButton.className = 'nav-link';
        tabButton.setAttribute('data-tab', tab.id);
        tabButton.textContent = tab.name;
        
        tabElement.appendChild(tabButton);
        
        // Insert before settings tab
        const settingsTab = mainTabs.querySelector('[data-tab="settings"]').parentElement;
        mainTabs.insertBefore(tabElement, settingsTab);
        
        // Add tab pane
        const tabPane = document.createElement('div');
        tabPane.className = 'tab-pane';
        tabPane.id = `${tab.id}-pane`;
        
        const container = document.createElement('div');
        container.className = 'items-container';
        container.id = `${tab.id}Container`;
        
        tabPane.appendChild(container);
        document.querySelector('.tab-content').appendChild(tabPane);
        
        // Add to settings
        const customTabItem = document.createElement('div');
        customTabItem.className = 'custom-tab-item';
        customTabItem.setAttribute('data-tab-id', tab.id);
        customTabItem.draggable = true;
        
        const dragHandle = document.createElement('div');
	dragHandle.className = 'drag-handle-simple';
	dragHandle.innerHTML = '⋮⋮';
	dragHandle.setAttribute('aria-label', 'Переместить вкладку');
        
        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.className = 'form-control form-control-sm';
        nameInput.value = tab.name;
        nameInput.placeholder = 'Название вкладки';
        nameInput.maxLength = MAX_TAB_NAME_LENGTH;
        
        // Счетчик символов для кастомных вкладок
        const counter = document.createElement('div');
        counter.style.cssText = 'font-size: 10px; color: #6c757d; margin-top: 2px; margin-right: 10px;';
        counter.textContent = `${tab.name.length}/${MAX_TAB_NAME_LENGTH}`;
        
        nameInput.addEventListener('input', function() {
            if (this.value.length > MAX_TAB_NAME_LENGTH) {
                this.value = this.value.substring(0, MAX_TAB_NAME_LENGTH);
                showAlert(`Максимум ${MAX_TAB_NAME_LENGTH} символов для названия вкладки!`, 'warning');
            }
            counter.textContent = `${this.value.length}/${MAX_TAB_NAME_LENGTH}`;
            counter.style.color = this.value.length > MAX_TAB_NAME_LENGTH * 0.9 ? '#dc3545' : '#6c757d';
        });
        
        const tabActions = document.createElement('div');
        tabActions.className = 'tab-actions';
        
        const saveBtn = document.createElement('button');
        saveBtn.className = 'btn btn-success btn-sm';
        saveBtn.textContent = '✓';
        saveBtn.addEventListener('click', () => updateCustomTabName(tab.id, nameInput.value));
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn btn-danger btn-sm';
        deleteBtn.textContent = '×';
        deleteBtn.addEventListener('click', () => deleteCustomTab(tab.id));
        
        tabActions.appendChild(saveBtn);
        tabActions.appendChild(deleteBtn);
        
        customTabItem.appendChild(dragHandle);
        customTabItem.appendChild(nameInput);
        customTabItem.appendChild(counter);
        customTabItem.appendChild(tabActions);
        
        customTabsContainer.appendChild(customTabItem);
        
        // Load items for this tab
        renderItems(tab.id);
    }
    
    function makeTabsSortable() {
        const tabItems = customTabsContainer.querySelectorAll('.custom-tab-item');
        
        tabItems.forEach(item => {
            item.addEventListener('dragstart', function(e) {
                draggedTab = this;
                this.classList.add('dragging-tab');
                e.dataTransfer.effectAllowed = 'move';
            });
            
            item.addEventListener('dragend', function() {
                this.classList.remove('dragging-tab');
                draggedTab = null;
                saveCustomTabsOrder();
            });
            
            item.addEventListener('dragover', function(e) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
            });
            
            item.addEventListener('drop', function(e) {
                e.preventDefault();
                if (draggedTab && draggedTab !== this) {
                    const allTabs = Array.from(customTabsContainer.querySelectorAll('.custom-tab-item'));
                    const thisIndex = allTabs.indexOf(this);
                    const draggedIndex = allTabs.indexOf(draggedTab);
                    
                    if (draggedIndex < thisIndex) {
                        customTabsContainer.insertBefore(draggedTab, this.nextSibling);
                    } else {
                        customTabsContainer.insertBefore(draggedTab, this);
                    }
                }
            });
        });
    }
    
    function saveCustomTabsOrder() {
        const tabItems = Array.from(customTabsContainer.querySelectorAll('.custom-tab-item'));
        const tabIds = tabItems.map(item => item.getAttribute('data-tab-id'));
        
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            const orderedTabs = tabIds.map(id => 
                customTabs.find(tab => tab.id === id)
            ).filter(tab => tab);
            
            items.customTabs = orderedTabs;
            customTabs = orderedTabs;
            chrome.storage.local.set({items: items}, function() {
                renderCustomTabs();
                chrome.runtime.sendMessage({action: "updateContextMenu"});
            });
        });
    }
    
    function addCustomTab() {
        if (customTabs.length >= 10) {
            maxTabsAlert.style.display = 'block';
            setTimeout(() => {
                maxTabsAlert.style.display = 'none';
            }, 3000);
            return;
        }
        
        const newTab = {
            id: 'custom_' + Date.now(),
            name: 'Новая вкладка'
        };
        
        customTabs.push(newTab);
        saveCustomTabs();
    }
    
    function updateCustomTabName(tabId, newName) {
        if (!newName.trim()) return;
        
        // Проверяем длину названия
        if (newName.length > MAX_TAB_NAME_LENGTH) {
            showAlert(`Название вкладки слишком длинное! Максимум ${MAX_TAB_NAME_LENGTH} символов.`, 'warning');
            return;
        }
        
        const tab = customTabs.find(t => t.id === tabId);
        if (tab) {
            tab.name = newName;
            saveCustomTabs();
        }
    }
    
    function deleteCustomTab(tabId) {
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            
            // Remove tab from custom tabs
            customTabs = customTabs.filter(tab => tab.id !== tabId);
            
            // Remove tab data
            delete items[tabId];
            
            items.customTabs = customTabs;
            chrome.storage.local.set({items: items}, function() {
                renderCustomTabs();
                chrome.runtime.sendMessage({action: "updateContextMenu"});
                
                // Switch to steps tab if deleted tab was active
                if (currentTab === tabId) {
                    switchTab('steps');
                }
            });
        });
    }
    
    function saveCustomTabs() {
        chrome.storage.local.get(['items'], function(result) {
            const items = result.items || getDefaultItems();
            items.customTabs = customTabs;
            chrome.storage.local.set({items: items}, function() {
                renderCustomTabs();
                chrome.runtime.sendMessage({action: "updateContextMenu"});
            });
        });
    }
    
    function updateTabCounter() {
        const totalTabs = customTabs.length;
        tabCounter.textContent = `Дополнительных вкладок: ${totalTabs}/10`;
    }
    
    function updateTabsScroll() {
        // Убираем скролл если нет кастомных вкладок
        const totalTabs = 4 + customTabs.length; // 4 стандартные вкладки
        if (totalTabs > 5) {
            mainTabs.classList.add('scrollable');
        } else {
            mainTabs.classList.remove('scrollable');
        }
    }
    
    function exportData() {
        chrome.storage.local.get(['items'], function(result) {
            const data = result.items || getDefaultItems();
            const dataStr = JSON.stringify(data, null, 2);
            const dataBlob = new Blob([dataStr], {type: 'application/json'});
            
            const url = URL.createObjectURL(dataBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'textbuffer_data.json';
            link.click();
            
            URL.revokeObjectURL(url);
        });
    }
    
    function importData(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                // Ограничиваем количество записей при импорте
                Object.keys(data).forEach(tab => {
                    if (Array.isArray(data[tab]) && data[tab].length > MAX_ITEMS_PER_TAB) {
                        data[tab] = data[tab].slice(0, MAX_ITEMS_PER_TAB);
                    }
                });
                
                chrome.storage.local.set({items: data}, function() {
                    loadCustomTabs();
                    loadItems();
                    chrome.runtime.sendMessage({action: "updateContextMenu"});
                    showAlert('Данные успешно импортированы!', 'success');
                });
            } catch (error) {
                showAlert('Ошибка при импорте файла', 'danger');
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    }
    
    function getDefaultItems() {
        return {
            steps: [],
            result: [],
            comments: [],
            customTabs: []
        };
    }
    
    function copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(function() {
            showAlert('Скопировано!', 'success');
        }).catch(function(err) {
            // Fallback
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            showAlert('Скопировано!', 'success');
        });
    }
    
    function showAlert(message, type) {
        copyAlert.textContent = message;
        copyAlert.className = `alert alert-${type} copy-alert`;
        copyAlert.style.display = 'block';
        setTimeout(() => {
            copyAlert.style.display = 'none';
        }, 3000);
    }
});