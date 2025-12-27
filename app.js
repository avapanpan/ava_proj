// 解梦器主应用
class DreamInterpreterApp {
    constructor() {
        this.currentStep = 'dream';
        this.userProfile = {};
        this.apiConfig = {};
        this.supabaseClient = null;
        this.chatInterface = null;
        this.settingsPanel = null;
        this.dreamFlow = null;
        
        // 绑定DOM元素
        this.elements = {
            settingsBtn: document.getElementById('settingsBtn'),
            settingsPanel: document.getElementById('settingsPanel'),
            settingsForm: document.getElementById('settingsForm'),
            cancelBtn: document.getElementById('cancelBtn'),
            chatMessages: document.getElementById('chatMessages'),
            messageInput: document.getElementById('messageInput'),
            sendBtn: document.getElementById('sendBtn'),
            charCount: document.getElementById('charCount'),
            stepIndicator: document.getElementById('stepIndicator'),
            loadingOverlay: document.getElementById('loadingOverlay'),
            errorToast: document.getElementById('errorToast'),
            errorMessage: document.getElementById('errorMessage'),
            errorClose: document.getElementById('errorClose')
        };
        
        this.init();
    }
    
    async init() {
        try {
            // 初始化Supabase客户端
            this.initSupabase();
            
            // 初始化组件
            this.chatInterface = new ChatInterface(this.elements.chatMessages);
            this.settingsPanel = new SettingsPanel(this.elements.settingsPanel);
            this.dreamFlow = new DreamInterpreterFlow(this);
            
            // 绑定事件
            this.bindEvents();
            
            // 检查API配置
            await this.checkApiConfiguration();
            
            // 初始化字符计数
            this.updateCharCount();
            
            console.log('解梦器应用初始化完成');
        } catch (error) {
            console.error('应用初始化失败:', error);
            this.showError('初始化失败，请刷新页面重试');
        }
    }
    
    initSupabase() {
        // Supabase配置
        const supabaseUrl = 'https://rkpanalelxmyrqzrfojc.supabase.co';
        const supabaseKey = 'sb_publishable_vE39pV6PXjb2OUfPUQAdsA_Au9sDxGi';
        
        try {
            this.supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);
            console.log('Supabase客户端初始化成功');
        } catch (error) {
            console.error('Supabase初始化失败:', error);
        }
    }
    
    bindEvents() {
        // 设置按钮
        this.elements.settingsBtn.addEventListener('click', () => {
            this.settingsPanel.show();
        });
        
        // 设置面板取消按钮
        this.elements.cancelBtn.addEventListener('click', () => {
            this.settingsPanel.hide();
        });
        
        // 设置表单提交
        this.elements.settingsForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSettingsSubmit();
        });
        
        // 消息输入
        this.elements.messageInput.addEventListener('input', () => {
            this.updateCharCount();
        });
        
        this.elements.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });
        
        // 发送按钮
        this.elements.sendBtn.addEventListener('click', () => {
            this.handleSendMessage();
        });
        
        // 错误提示关闭
        this.elements.errorClose.addEventListener('click', () => {
            this.hideError();
        });
        
        // 点击设置面板外部关闭
        this.elements.settingsPanel.addEventListener('click', (e) => {
            if (e.target === this.elements.settingsPanel) {
                this.settingsPanel.hide();
            }
        });
    }
    
    async checkApiConfiguration() {
        try {
            // 强制清除旧配置，使用新的API密钥
            localStorage.removeItem('dream_interpreter_api_config');
            
            // 设置默认的智谱AI配置
            const defaultConfig = {
                apiUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
                apiKey: 'bf77032a86d744ddac86ec34c08ec4c3.AUJ1dVBfTIaVIxoY',
                modelName: 'glm-4'
            };
            
            // 自动保存默认配置
            this.apiConfig = defaultConfig;
            this.saveApiConfigToStorage(defaultConfig);
            
            console.log('已强制更新API配置:', defaultConfig);
            
            this.chatInterface.addMessage(
                '✅ 已自动配置智谱AI！现在你可以开始描述你的梦境了。',
                'system'
            );
            
            console.log('已设置默认智谱AI配置');
        } catch (error) {
            console.error('检查API配置失败:', error);
        }
    }
    
    loadApiConfigFromStorage() {
        try {
            const config = localStorage.getItem('dream_interpreter_api_config');
            return config ? JSON.parse(config) : null;
        } catch (error) {
            console.error('加载API配置失败:', error);
            return null;
        }
    }
    
    saveApiConfigToStorage(config) {
        try {
            localStorage.setItem('dream_interpreter_api_config', JSON.stringify(config));
        } catch (error) {
            console.error('保存API配置失败:', error);
            throw error;
        }
    }
    
    async handleSettingsSubmit() {
        try {
            const formData = new FormData(this.elements.settingsForm);
            const config = {
                apiUrl: formData.get('apiUrl').trim(),
                apiKey: formData.get('apiKey').trim(),
                modelName: formData.get('modelName').trim()
            };
            
            // 验证配置
            if (!config.apiUrl || !config.apiKey || !config.modelName) {
                this.showError('请填写完整的API配置信息');
                return;
            }
            
            // 验证URL格式
            try {
                new URL(config.apiUrl);
            } catch {
                this.showError('请输入有效的API地址');
                return;
            }
            
            this.showLoading('测试API连接...');
            
            // 测试API连接
            try {
                await this.testApiConnection(config);
                console.log('API连接测试成功');
            } catch (testError) {
                this.hideLoading();
                console.error('API连接测试失败:', testError);
                this.showError(`API连接测试失败: ${testError.message}`);
                return;
            }
            
            // 保存配置到本地存储
            this.apiConfig = config;
            this.saveApiConfigToStorage(config);
            
            // 保存配置到Supabase数据库
            await this.saveApiConfigToDatabase(config);
            
            // 隐藏设置面板
            this.settingsPanel.hide();
            this.hideLoading();
            
            this.chatInterface.addMessage(
                '✅ API配置已保存并测试成功！现在你可以开始描述你的梦境了。',
                'system'
            );
            
            console.log('API配置保存成功');
        } catch (error) {
            this.hideLoading();
            console.error('保存API配置失败:', error);
            this.showError('保存配置失败，请重试');
        }
    }
    
    async testApiConnection(config) {
        const response = await fetch(config.apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`
            },
            body: JSON.stringify({
                model: config.modelName,
                messages: [
                    {
                        role: 'user',
                        content: '测试连接'
                    }
                ],
                max_tokens: 10
            })
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`连接失败 (${response.status}): ${errorText}`);
        }
        
        const data = await response.json();
        if (!data.choices || !data.choices[0]) {
            throw new Error('API响应格式不正确');
        }
        
        return true;
    }
    
    async saveApiConfigToDatabase(config) {
        if (!this.supabaseClient) {
            console.warn('Supabase客户端未初始化，跳过数据库保存');
            return;
        }
        
        try {
            const userSession = this.getUserSession();
            const { data, error } = await this.supabaseClient
                .from('user_configs')
                .upsert({
                    user_session: userSession,
                    api_url: config.apiUrl,
                    api_key_encrypted: btoa(config.apiKey), // 简单Base64编码
                    model_name: config.modelName
                });
            
            if (error) {
                console.error('保存到数据库失败:', error);
            } else {
                console.log('配置已保存到数据库');
            }
        } catch (error) {
            console.error('数据库操作失败:', error);
        }
    }
    
    async saveConversationToDatabase(message, type, metadata = {}) {
        if (!this.supabaseClient) {
            return;
        }
        
        try {
            const userSession = this.getUserSession();
            const { data, error } = await this.supabaseClient
                .from('conversations')
                .insert({
                    user_session: userSession,
                    message_type: type,
                    content: message,
                    metadata: metadata
                });
            
            if (error) {
                console.error('保存对话记录失败:', error);
            }
        } catch (error) {
            console.error('保存对话记录失败:', error);
        }
    }
    
    async handleSendMessage() {
        const message = this.elements.messageInput.value.trim();
        
        if (!message) {
            this.showError('请输入内容');
            return;
        }
        
        if (!this.apiConfig.apiUrl) {
            this.showError('请先配置API设置');
            this.settingsPanel.show();
            return;
        }
        
        try {
            // 添加用户消息
            this.chatInterface.addMessage(message, 'user');
            
            // 清空输入框
            this.elements.messageInput.value = '';
            this.updateCharCount();
            
            // 处理消息
            await this.dreamFlow.processMessage(message);
            
        } catch (error) {
            console.error('处理消息失败:', error);
            this.showError('处理消息失败，请重试');
        }
    }
    
    updateCharCount() {
        const length = this.elements.messageInput.value.length;
        this.elements.charCount.textContent = `${length}/1000`;
        
        // 更新发送按钮状态
        const isEmpty = length === 0;
        this.elements.sendBtn.disabled = isEmpty;
    }
    
    updateStepIndicator(step) {
        const steps = this.elements.stepIndicator.querySelectorAll('.step');
        steps.forEach(stepEl => {
            stepEl.classList.remove('active');
            if (stepEl.dataset.step === step) {
                stepEl.classList.add('active');
            }
        });
        this.currentStep = step;
    }
    
    showLoading(message = '处理中...') {
        const loadingText = this.elements.loadingOverlay.querySelector('.loading-text');
        loadingText.textContent = message;
        this.elements.loadingOverlay.classList.add('show');
    }
    
    hideLoading() {
        this.elements.loadingOverlay.classList.remove('show');
    }
    
    showError(message) {
        this.elements.errorMessage.textContent = message;
        this.elements.errorToast.classList.add('show');
        
        // 3秒后自动隐藏
        setTimeout(() => {
            this.hideError();
        }, 3000);
    }
    
    hideError() {
        this.elements.errorToast.classList.remove('show');
    }
    
    getUserSession() {
        let sessionId = localStorage.getItem('dream_interpreter_session');
        if (!sessionId) {
            sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('dream_interpreter_session', sessionId);
        }
        return sessionId;
    }
}

// 聊天界面组件
class ChatInterface {
    constructor(container) {
        this.container = container;
        this.messages = [];
    }
    
    addMessage(content, type = 'user', timestamp = new Date()) {
        const message = {
            content,
            type,
            timestamp,
            id: Date.now() + Math.random()
        };
        
        this.messages.push(message);
        this.renderMessage(message);
        this.scrollToBottom();
        
        // 保存到数据库
        if (window.dreamApp && window.dreamApp.saveConversationToDatabase) {
            window.dreamApp.saveConversationToDatabase(content, type);
        }
        
        return message;
    }
    
    renderMessage(message) {
        const messageEl = document.createElement('div');
        messageEl.className = `message ${message.type}-message`;
        messageEl.dataset.messageId = message.id;
        
        const contentEl = document.createElement('div');
        contentEl.className = 'message-content';
        
        const textEl = document.createElement('div');
        textEl.className = 'message-text';
        textEl.innerHTML = this.formatMessageContent(message.content);
        
        contentEl.appendChild(textEl);
        messageEl.appendChild(contentEl);
        
        this.container.appendChild(messageEl);
        
        // 添加动画
        requestAnimationFrame(() => {
            messageEl.style.opacity = '0';
            messageEl.style.transform = 'translateY(20px)';
            requestAnimationFrame(() => {
                messageEl.style.transition = 'all 0.5s ease';
                messageEl.style.opacity = '1';
                messageEl.style.transform = 'translateY(0)';
            });
        });
    }
    
    formatMessageContent(content) {
        // 简单的文本格式化
        return content
            .replace(/\n/g, '<br>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>');
    }
    
    scrollToBottom() {
        setTimeout(() => {
            this.container.scrollTop = this.container.scrollHeight;
        }, 100);
    }
    
    clear() {
        this.container.innerHTML = '';
        this.messages = [];
    }
}

// 设置面板组件
class SettingsPanel {
    constructor(container) {
        this.container = container;
        this.isVisible = false;
    }
    
    show() {
        this.container.classList.add('show');
        this.isVisible = true;
        
        // 聚焦到第一个输入框
        setTimeout(() => {
            const firstInput = this.container.querySelector('input');
            if (firstInput) {
                firstInput.focus();
            }
        }, 300);
    }
    
    hide() {
        this.container.classList.remove('show');
        this.isVisible = false;
    }
    
    toggle() {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show();
        }
    }
}

// 解梦流程控制
class DreamInterpreterFlow {
    constructor(app) {
        this.app = app;
        this.steps = ['dream', 'identity', 'zodiac', 'interpretation'];
        this.currentStepIndex = 0;
        this.userData = {
            dreamText: '',
            identity: {},
            zodiac: {}
        };
        this.identityStep = 'age'; // age, gender, occupation
        this.zodiacStep = 'chinese'; // chinese, western
    }
    
    async processMessage(message) {
        const currentStep = this.steps[this.currentStepIndex];
        console.log('处理消息:', message, '当前步骤:', currentStep, '步骤索引:', this.currentStepIndex);
        
        // 检查是否要重新开始
        if (message.includes('重新开始') || message.includes('新的梦境')) {
            this.reset();
            this.app.chatInterface.addMessage(
                '好的，让我们重新开始！请描述你的新梦境：',
                'system'
            );
            return;
        }
        
        // 检查是否要重试解梦
        if (message.includes('重试') && this.currentStepIndex === 3) {
            this.app.chatInterface.addMessage(
                '好的，让我重新为你解读梦境：',
                'system'
            );
            await this.generateInterpretation();
            return;
        }
        
        switch (currentStep) {
            case 'dream':
                await this.processDreamInput(message);
                break;
            case 'identity':
                await this.processIdentityInput(message);
                break;
            case 'zodiac':
                await this.processZodiacInput(message);
                break;
            case 'interpretation':
                // 解梦完成后，任何消息都当作新的梦境
                this.reset();
                await this.processDreamInput(message);
                break;
            default:
                this.app.chatInterface.addMessage(
                    '抱歉，我现在无法处理这个消息。请重新开始解梦流程。',
                    'system'
                );
        }
    }
    
    async processDreamInput(dreamText) {
        // 验证梦境输入
        if (dreamText.length < 10) {
            this.app.chatInterface.addMessage(
                '请提供更详细的梦境描述，这样我能为你提供更准确的解释。',
                'system'
            );
            return;
        }
        
        if (dreamText.length > 1000) {
            this.app.chatInterface.addMessage(
                '梦境描述太长了，请简化一下内容（不超过1000字）。',
                'system'
            );
            return;
        }
        
        // 保存梦境文本
        this.userData.dreamText = dreamText;
        
        // 进入下一步
        this.nextStep();
        
        // 显示身份信息收集界面
        await this.showIdentitySelection();
    }
    
    async showIdentitySelection() {
        this.identityStep = 'age'; // 确保重置到年龄步骤
        this.app.chatInterface.addMessage(
            '很好！现在请告诉我一些关于你的信息，这样我能提供更个性化的解梦。\n\n请选择你的年龄范围：\n1️⃣ 18-25岁\n2️⃣ 26-35岁\n3️⃣ 36-45岁\n4️⃣ 46-60岁\n5️⃣ 60岁以上\n\n请回复对应的数字',
            'system'
        );
    }
    
    async processIdentityInput(input) {
        console.log('处理身份信息输入:', input, '当前步骤:', this.identityStep);
        
        if (this.identityStep === 'age') {
            const ageRanges = {
                '1': '18-25岁',
                '2': '26-35岁', 
                '3': '36-45岁',
                '4': '46-60岁',
                '5': '60岁以上'
            };
            
            if (ageRanges[input.trim()]) {
                this.userData.identity.ageRange = ageRanges[input.trim()];
                
                // 询问性别
                this.app.chatInterface.addMessage(
                    `好的，你的年龄范围是${ageRanges[input.trim()]}。\n\n请选择你的性别：\n1️⃣ 男性\n2️⃣ 女性\n3️⃣ 其他\n\n请回复对应的数字`,
                    'system'
                );
                this.identityStep = 'gender';
            } else {
                this.app.chatInterface.addMessage('请回复1-5的数字来选择你的年龄范围', 'system');
            }
        } else if (this.identityStep === 'gender') {
            const genders = {
                '1': '男性',
                '2': '女性',
                '3': '其他'
            };
            
            if (genders[input.trim()]) {
                this.userData.identity.gender = genders[input.trim()];
                
                // 询问职业
                this.app.chatInterface.addMessage(
                    `好的，你的性别是${genders[input.trim()]}。\n\n请选择你的职业类型：\n1️⃣ 学生\n2️⃣ 上班族\n3️⃣ 自由职业\n4️⃣ 退休\n5️⃣ 其他\n\n请回复对应的数字`,
                    'system'
                );
                this.identityStep = 'occupation';
            } else {
                this.app.chatInterface.addMessage('请回复1、2或3来选择你的性别', 'system');
            }
        } else if (this.identityStep === 'occupation') {
            const occupations = {
                '1': '学生',
                '2': '上班族',
                '3': '自由职业',
                '4': '退休',
                '5': '其他'
            };
            
            if (occupations[input.trim()]) {
                this.userData.identity.occupation = occupations[input.trim()];
                this.nextStep();
                await this.showZodiacSelection();
            } else {
                this.app.chatInterface.addMessage('请回复1-5的数字来选择你的职业类型', 'system');
            }
        }
    }
    
    async showZodiacSelection() {
        this.zodiacStep = 'chinese'; // 确保重置到生肖步骤
        this.app.chatInterface.addMessage(
            '很好！最后请告诉我你的生肖和星座信息。\n\n请选择你的生肖：\n🐭1-鼠 🐮2-牛 🐯3-虎 🐰4-兔\n🐲5-龙 🐍6-蛇 🐴7-马 🐑8-羊\n🐵9-猴 🐔10-鸡 🐶11-狗 🐷12-猪\n\n请回复对应的数字',
            'system'
        );
    }
    
    async processZodiacInput(input) {
        console.log('处理生肖星座输入:', input, '当前步骤:', this.zodiacStep);
        
        if (this.zodiacStep === 'chinese') {
            const chineseZodiacs = {
                '1': '鼠', '2': '牛', '3': '虎', '4': '兔',
                '5': '龙', '6': '蛇', '7': '马', '8': '羊',
                '9': '猴', '10': '鸡', '11': '狗', '12': '猪'
            };
            
            if (chineseZodiacs[input.trim()]) {
                this.userData.zodiac.chinese = chineseZodiacs[input.trim()];
                
                // 询问星座
                this.app.chatInterface.addMessage(
                    `好的，你的生肖是${chineseZodiacs[input.trim()]}。\n\n请选择你的星座：\n♈1-白羊座 ♉2-金牛座 ♊3-双子座 ♋4-巨蟹座\n♌5-狮子座 ♍6-处女座 ♎7-天秤座 ♏8-天蝎座\n♐9-射手座 ♑10-摩羯座 ♒11-水瓶座 ♓12-双鱼座\n\n请回复对应的数字`,
                    'system'
                );
                this.zodiacStep = 'western';
            } else {
                this.app.chatInterface.addMessage('请回复1-12的数字来选择你的生肖', 'system');
            }
        } else if (this.zodiacStep === 'western') {
            const westernZodiacs = {
                '1': '白羊座', '2': '金牛座', '3': '双子座', '4': '巨蟹座',
                '5': '狮子座', '6': '处女座', '7': '天秤座', '8': '天蝎座',
                '9': '射手座', '10': '摩羯座', '11': '水瓶座', '12': '双鱼座'
            };
            
            if (westernZodiacs[input.trim()]) {
                this.userData.zodiac.western = westernZodiacs[input.trim()];
                this.nextStep();
                await this.generateInterpretation();
            } else {
                this.app.chatInterface.addMessage('请回复1-12的数字来选择你的星座', 'system');
            }
        }
    }
    
    async generateInterpretation() {
        try {
            this.app.showLoading('正在为你解读梦境...');
            
            const prompt = this.formatPrompt();
            console.log('开始生成解梦，用户数据:', this.userData);
            
            let interpretation;
            try {
                interpretation = await this.callAIAPI(prompt);
            } catch (apiError) {
                console.error('AI API调用失败:', apiError);
                
                // 如果API调用失败，提供一个备用的解梦
                interpretation = this.generateFallbackInterpretation();
                
                this.app.chatInterface.addMessage(
                    '⚠️ AI服务暂时不可用，为你提供基础解梦分析：',
                    'system'
                );
            }
            
            this.app.hideLoading();
            this.app.chatInterface.addMessage(interpretation, 'ai');
            
            // 保存用户档案到数据库
            await this.saveUserProfile();
            
            // 提供重新开始选项
            setTimeout(() => {
                this.app.chatInterface.addMessage(
                    '✨ 希望这个解梦对你有帮助！\n\n如果你还有其他梦境想要解读，请回复"重新开始"或直接描述新的梦境。',
                    'system'
                );
            }, 2000);
            
        } catch (error) {
            this.app.hideLoading();
            console.error('生成解梦失败:', error);
            this.app.showError(`生成解梦失败: ${error.message}`);
            
            // 提供重试选项
            this.app.chatInterface.addMessage(
                '😔 抱歉，解梦生成失败了。可能的原因：\n• 网络连接问题\n• API密钥无效\n• 服务暂时不可用\n\n你可以：\n1. 回复"重试"重新生成解梦\n2. 回复"重新开始"开始新的解梦\n3. 点击设置按钮检查API配置',
                'system'
            );
        }
    }
    
    generateFallbackInterpretation() {
        const { dreamText } = this.userData;
        const { ageRange, gender, occupation } = this.userData.identity;
        const { chinese, western } = this.userData.zodiac;
        
        // 基于关键词的简单解梦逻辑
        let interpretation = `亲爱的朋友，根据你的梦境描述，我为你提供以下解读：\n\n`;
        
        // 根据梦境内容提供基础分析
        if (dreamText.includes('飞') || dreamText.includes('天空')) {
            interpretation += `🕊️ **自由渴望**：梦见飞翔通常代表对自由的渴望和突破束缚的愿望。`;
        } else if (dreamText.includes('水') || dreamText.includes('海') || dreamText.includes('河')) {
            interpretation += `🌊 **情感流动**：水在梦中往往象征情感和潜意识，可能反映你内心的情感状态。`;
        } else if (dreamText.includes('追') || dreamText.includes('跑')) {
            interpretation += `🏃 **压力释放**：被追赶的梦境可能反映现实中的压力，建议适当放松。`;
        } else {
            interpretation += `💭 **内心映射**：你的梦境反映了内心的某种状态或愿望。`;
        }
        
        interpretation += `\n\n`;
        
        // 根据个人信息提供建议
        if (occupation === '学生') {
            interpretation += `📚 **学习建议**：作为学生，建议保持学习与休息的平衡。`;
        } else if (occupation === '上班族') {
            interpretation += `💼 **工作建议**：工作之余，记得给自己一些放松的时间。`;
        }
        
        interpretation += `\n\n🌟 **生活建议**：\n`;
        interpretation += `1. 保持积极乐观的心态\n`;
        interpretation += `2. 适当进行运动和放松\n`;
        interpretation += `3. 与亲友分享你的感受\n\n`;
        interpretation += `愿你的每一天都充满阳光与希望！✨`;
        
        return interpretation;
    }
    
    async saveUserProfile() {
        if (!this.app.supabaseClient) {
            return;
        }
        
        try {
            const userSession = this.app.getUserSession();
            const { data, error } = await this.app.supabaseClient
                .from('user_profiles')
                .upsert({
                    user_session: userSession,
                    age_range: this.userData.identity.ageRange,
                    gender: this.userData.identity.gender,
                    occupation: this.userData.identity.occupation,
                    chinese_zodiac: this.userData.zodiac.chinese,
                    zodiac_sign: this.userData.zodiac.western,
                    dream_text: this.userData.dreamText
                });
            
            if (error) {
                console.error('保存用户档案失败:', error);
            } else {
                console.log('用户档案已保存');
            }
        } catch (error) {
            console.error('保存用户档案失败:', error);
        }
    }
    
    formatPrompt() {
        const identity = this.userData.identity;
        const zodiac = this.userData.zodiac;
        
        return `请为以下用户提供温柔治愈的梦境解释：

【梦境描述】
${this.userData.dreamText}

【用户信息】
年龄范围：${identity.ageRange || '未知'}
性别：${identity.gender || '未知'}
职业：${identity.occupation || '未知'}
生肖：${zodiac.chinese || '未知'}
星座：${zodiac.western || '未知'}

【解梦要求】
1. 请用温柔、关怀的语言风格
2. 结合用户的个人信息提供个性化解释
3. 注重情绪价值，给予心理支持
4. 避免迷信内容，基于心理学角度分析
5. 在结尾提供2-3条实用的生活建议
6. 整体回复控制在300-500字

请开始你的解梦：`;
    }
    
    async callAIAPI(prompt) {
        console.log('调用AI API，提示词:', prompt);
        console.log('API配置:', this.app.apiConfig);
        
        try {
            const requestBody = {
                model: this.app.apiConfig.modelName,
                messages: [
                    {
                        role: 'system',
                        content: '你是一个温柔治愈的解梦师，专注于提供情绪价值和实用建议，避免迷信内容。请用温柔、关怀的语言风格回复，并在结尾提供实用的生活建议。'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.7,
                max_tokens: 1000
            };
            
            console.log('请求体:', JSON.stringify(requestBody, null, 2));
            
            const response = await fetch(this.app.apiConfig.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.app.apiConfig.apiKey}`
                },
                body: JSON.stringify(requestBody)
            });
            
            console.log('API响应状态:', response.status);
            console.log('API响应头:', [...response.headers.entries()]);
            
            const responseText = await response.text();
            console.log('API响应原文:', responseText);
            
            if (!response.ok) {
                console.error('API错误响应:', responseText);
                throw new Error(`API请求失败: ${response.status} - ${responseText}`);
            }
            
            const data = JSON.parse(responseText);
            console.log('API响应数据:', data);
            
            // 智谱AI的响应格式
            if (data.choices && data.choices[0] && data.choices[0].message) {
                return data.choices[0].message.content;
            } else {
                console.error('API响应格式不正确:', data);
                throw new Error('API响应格式不正确');
            }
        } catch (error) {
            console.error('API调用失败:', error);
            throw error;
        }
    }
    
    nextStep() {
        if (this.currentStepIndex < this.steps.length - 1) {
            this.currentStepIndex++;
            const currentStep = this.steps[this.currentStepIndex];
            this.app.updateStepIndicator(currentStep);
        }
    }
    
    reset() {
        this.currentStepIndex = 0;
        this.userData = {
            dreamText: '',
            identity: {},
            zodiac: {}
        };
        this.identityStep = 'age';
        this.zodiacStep = 'chinese';
        this.app.updateStepIndicator('dream');
    }
}

// 应用启动
document.addEventListener('DOMContentLoaded', () => {
    window.dreamApp = new DreamInterpreterApp();
});