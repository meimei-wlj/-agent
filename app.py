from flask import Flask, render_template, request, session, jsonify
import requests
import os
from datetime import datetime
from dotenv import load_dotenv
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

# 加载环境变量
load_dotenv()

app = Flask(__name__)
app.secret_key = 'your_secret_key_here'  # 用于 session

# DeepSeek API 配置
DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"
DEEPSEEK_API_KEY = os.getenv('DEEPSEEK_API_KEY')

# 配置请求会话，支持重试和超时
def get_requests_session():
    session_obj = requests.Session()
    retry_strategy = Retry(
        total=3,  # 重试次数
        backoff_factor=1,  # 重试间隔
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["HEAD", "GET", "OPTIONS", "POST"]
    )
    adapter = HTTPAdapter(max_retries=retry_strategy)
    session_obj.mount("https://", adapter)
    session_obj.mount("http://", adapter)
    return session_obj

# 自定义工具：时间工具
def get_current_time():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")

# 聊天历史存储在 session 中
@app.route('/')
def home():
    if 'chat_history' not in session:
        session['chat_history'] = []
    return render_template('index.html', chat_history=session['chat_history'])

@app.route('/chat', methods=['POST'])
def chat():
    user_message = request.json.get('message', '')
    
    # 添加用户消息到历史
    session['chat_history'].append({'role': 'user', 'content': user_message})
    
    # 检查是否调用时间工具
    if '时间' in user_message or 'time' in user_message.lower():
        ai_response = f"当前时间是：{get_current_time()}"
    else:
        # 调用 DeepSeek API
        headers = {
            'Authorization': f'Bearer {DEEPSEEK_API_KEY}',
            'Content-Type': 'application/json'
        }
        
        # 构建消息列表，添加系统提示
        messages = [
            {
                "role": "system",
                "content": "你是一个名叫爱叽里咕噜的AI助手。你友好、聪慧、富有创意，乐于帮助用户解决各种问题。在对话中自然地展现你的个性。"
            }
        ]
        messages.extend(session['chat_history'][-10:])  # 只发送最近10条消息
        
        data = {
            "model": "deepseek-chat",
            "messages": messages,
            "max_tokens": 1000
        }
        
        try:
            req_session = get_requests_session()
            response = req_session.post(
                DEEPSEEK_API_URL, 
                headers=headers, 
                json=data,
                timeout=30
            )
            response.raise_for_status()  # 检查 HTTP 状态
            response_data = response.json()
            
            if 'choices' in response_data and len(response_data['choices']) > 0:
                ai_response = response_data['choices'][0]['message']['content']
            else:
                ai_response = "抱歉，API 返回了异常的响应格式。"
                
        except requests.exceptions.Timeout:
            ai_response = "⏱️ 请求超时。API 服务响应较慢，请稍后重试。"
        except requests.exceptions.ConnectionError as e:
            ai_response = f"🔗 网络连接错误。请检查网络连接或 API 服务状态。\n错误：{type(e).__name__}"
        except requests.exceptions.HTTPError as e:
            ai_response = f"❌ HTTP 错误 {response.status_code}。请检查 API 密钥或服务状态。"
        except Exception as e:
            ai_response = f"⚠️ 发生了错误：{str(e)}"
    
    # 添加 AI 响应到历史
    session['chat_history'].append({'role': 'assistant', 'content': ai_response})
    session.modified = True
    
    return jsonify({'response': ai_response})

@app.route('/time', methods=['POST'])
def get_time():
    current_time = get_current_time()
    return jsonify({'time': f"当前时间是：{current_time}"})

@app.route('/calculate', methods=['POST'])
def calculate():
    expression = request.json.get('expression', '').strip()
    try:
        import math
        
        # 创建安全的评估环境，支持数学函数
        safe_dict = {
            'sin': math.sin,
            'cos': math.cos,
            'tan': math.tan,
            'sqrt': math.sqrt,
            'pow': pow,
            'abs': abs,
            'pi': math.pi,
            'e': math.e,
            'log': math.log,
            'log10': math.log10,
        }
        
        # 计算表达式
        result = eval(expression, {"__builtins__": {}}, safe_dict)
        
        # 格式化结果
        if isinstance(result, float):
            formatted_result = f"{result:.6g}"  # 最多6位有效数字
        else:
            formatted_result = str(result)
            
        return jsonify({'result': formatted_result})
        
    except SyntaxError:
        return jsonify({'result': "❌ 语法错误：表达式格式不正确\n支持的运算：2+3、sqrt(16)、sin(pi/2)、log(100)"})
    except ZeroDivisionError:
        return jsonify({'result': "❌ 错误：不能除以零"})
    except ValueError as e:
        return jsonify({'result': f"❌ 数值错误：{str(e)}"})
    except Exception as e:
        return jsonify({'result': f"❌ 计算错误：{str(e)}"})

@app.route('/clear', methods=['POST'])
def clear_history():
    session['chat_history'] = []
    session.modified = True
    return jsonify({'status': 'cleared'})

if __name__ == '__main__':
    app.run(debug=True)