document.addEventListener('DOMContentLoaded', function() {
    const messageInput = document.getElementById('message-input');
    const sendButton = document.getElementById('send-button');
    const clearButton = document.getElementById('clear-button');
    const timeButton = document.getElementById('time-button');
    const calcButton = document.getElementById('calc-button');
    const calcArea = document.getElementById('calc-area');
    const calcInput = document.getElementById('calc-input');
    const calcSubmit = document.getElementById('calc-submit');
    const calcResult = document.getElementById('calc-result');
    const chatBox = document.getElementById('chat-box');

    let isTyping = false;

    sendButton.addEventListener('click', sendMessage);
    clearButton.addEventListener('click', clearHistory);
    timeButton.addEventListener('click', showTime);
    calcButton.addEventListener('click', toggleCalculator);
    calcSubmit.addEventListener('click', calculate);
    messageInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    loadChatHistory();

    function sendMessage() {
        const message = messageInput.value.trim();
        if (message === '' || isTyping) return;

        addMessage('你', message, 'user-message');
        messageInput.value = '';
        setInputDisabled(true);

        const thinkingMessage = addMessage('爱叽里咕噜', '正在思考...', 'ai-message thinking');

        fetch('/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message: message }),
            credentials: 'include'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            thinkingMessage.remove();
            typeWriter('爱叽里咕噜', data.response || '抱歉，我没有理解你的意思。', 'ai-message');
            saveChatHistory();
        })
        .catch(error => {
            console.error('Error:', error);
            thinkingMessage.remove();
            addMessage('爱叽里咕噜', `⚠️ 连接错误：${error.message}。请确保服务器正在运行。`, 'ai-message');
            setInputDisabled(false);
        });
    }

    function clearHistory() {
        if (!confirm('确定要清除所有聊天记录吗？')) return;

        fetch('/clear', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.status === 'cleared') {
                chatBox.innerHTML = '';
                localStorage.removeItem('chatHistory');
                addMessage('爱叽里咕噜', '聊天记录已清除。', 'ai-message');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            addMessage('爱叽里咕噜', `⚠️ 清除失败：${error.message}`, 'ai-message');
        });
    }

    function showTime() {
        if (isTyping) return;

        const thinkingMessage = addMessage('爱叽里咕噜', '正在获取时间...', 'ai-message thinking');

        fetch('/time', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            thinkingMessage.remove();
            typeWriter('爱叽里咕噜', data.time, 'ai-message');
        })
        .catch(error => {
            console.error('Error:', error);
            thinkingMessage.remove();
            addMessage('爱叽里咕噜', `⚠️ 获取时间失败：${error.message}`, 'ai-message');
        });
    }

    function toggleCalculator() {
        calcArea.style.display = calcArea.style.display === 'none' ? 'block' : 'none';
    }

    function calculate() {
        const expression = calcInput.value.trim();
        if (expression === '') return;

        calcInput.value = '';
        calcResult.style.display = 'none';

        const thinkingMessage = addMessage('爱叽里咕噜', '正在计算...', 'ai-message thinking');

        fetch('/calculate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ expression: expression }),
            credentials: 'include'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            thinkingMessage.remove();
            typeWriter('爱叽里咕噜', `计算结果：${data.result}`, 'ai-message');
        })
        .catch(error => {
            console.error('Error:', error);
            thinkingMessage.remove();
            addMessage('爱叽里咕噜', `⚠️ 计算错误：${error.message}`, 'ai-message');
        });
    }

    function addMessage(sender, content, className) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ' + className;
        messageDiv.innerHTML = `<strong>${sender}:</strong> ${content}`;
        chatBox.appendChild(messageDiv);
        scrollToBottom();
        return messageDiv;
    }

    function typeWriter(sender, text, className) {
        isTyping = true;
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ' + className;
        const senderDiv = document.createElement('strong');
        senderDiv.textContent = sender + ': ';
        messageDiv.appendChild(senderDiv);
        const textSpan = document.createElement('span');
        messageDiv.appendChild(textSpan);
        chatBox.appendChild(messageDiv);

        let i = 0;
        const timer = setInterval(() => {
            if (i < text.length) {
                textSpan.textContent += text.charAt(i);
                i++;
                scrollToBottom();
            } else {
                clearInterval(timer);
                isTyping = false;
                setInputDisabled(false);
            }
        }, 30);

        return messageDiv;
    }

    function scrollToBottom() {
        setTimeout(() => {
            chatBox.scrollTop = chatBox.scrollHeight;
        }, 100);
    }

    function setInputDisabled(disabled) {
        messageInput.disabled = disabled;
        sendButton.disabled = disabled;
        timeButton.disabled = disabled;
        calcButton.disabled = disabled;
        clearButton.disabled = disabled;
    }

    function saveChatHistory() {
        const messages = [];
        document.querySelectorAll('.message').forEach(msg => {
            const strongText = msg.querySelector('strong')?.textContent || '';
            const content = msg.textContent.replace(strongText, '').trim();
            messages.push({
                sender: strongText.replace(': ', ''),
                content: content
            });
        });
        localStorage.setItem('chatHistory', JSON.stringify(messages));
    }

    function loadChatHistory() {
        const saved = localStorage.getItem('chatHistory');
        if (!saved) return;

        try {
            const messages = JSON.parse(saved);
            messages.forEach(msg => {
                const className = msg.sender === '你' ? 'user-message' : 'ai-message';
                addMessage(msg.sender, msg.content, className);
            });
            scrollToBottom();
        } catch (error) {
            console.error('加载历史失败：', error);
            localStorage.removeItem('chatHistory');
        }
    }
});