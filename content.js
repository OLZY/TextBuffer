// This script will be injected into web pages
// It handles the text insertion from context menu

// Listen for messages from the background script
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.action === "insertText") {
        insertText(request.text);
        sendResponse({success: true});
    }
    return true;
});

// Function to insert text at cursor position
function insertText(text) {
    const activeElement = document.activeElement;
    
    if (activeElement && (activeElement.tagName === 'INPUT' || 
                          activeElement.tagName === 'TEXTAREA' || 
                          activeElement.isContentEditable)) {
        
        // For input and textarea
        if (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA') {
            const start = activeElement.selectionStart;
            const end = activeElement.selectionEnd;
            
            activeElement.value = activeElement.value.substring(0, start) + 
                                 text + 
                                 activeElement.value.substring(end);
            
            // Set cursor position after inserted text
            activeElement.selectionStart = activeElement.selectionEnd = start + text.length;
        } 
        // For contenteditable elements
        else if (activeElement.isContentEditable) {
            document.execCommand('insertText', false, text);
        }
        
        // Trigger input event for React and other frameworks
        activeElement.dispatchEvent(new Event('input', { bubbles: true }));
        activeElement.dispatchEvent(new Event('change', { bubbles: true }));
        
        return true;
    }
    
    return false;
}