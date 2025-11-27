/* eslint-disable @typescript-eslint/no-unused-vars */

function Websocket() {
  let ws = null;
  const state = {
    instance: null,
    callback: null, // 回调函数
    wsUrl: '', // ws路径
    websocketError: 0, // 初始化重联次数
    websocketErrorMax: 1000, // 最大重连次数
    status: '',
  };

  const init = (url = '', websocketError = 0, callback = (e) => {}) => {
    state.instance = '';
    state.callback = callback;
    state.wsUrl = url; // ws路径
    state.websocketError = websocketError; // 初始化重联次数

    socketInit(url);
  };

  // 初始化socket
  const socketInit = (url) => {
    if (url !== undefined) {
      ws = new WebSocket(url);
      ws.onopen = (e) => {
        state.status = 'open';
        // getMessage();
        getMsgAtPage(state.callback);
      };

      ws.close = (msg) => {

        // 重连
        // if(state.websocketError < state.websocketErrorMax){
        //     setTimeout(()=>{
        //         socketInit(url)
        //     },500)
        // }else{
        //     console.log('组件销毁或者重连数次过多')
        // }
        if (!msg === 'close') {
          setTimeout(() => {
            socketInit(url);
          }, 500);
        }
      };

      ws.onerror = (err) => {
        state.websocketError++;
        setTimeout(() => {
          socketInit(url);
        }, 500);
      };
    }
  };

  // // 接受消息
  // const getMessage = (callback = () => {}) => {
  //   ws.onmessage = (e) => {
  //     state.callback(e);
  //   };
  // };

  // 不同页面接受消息：兼容性更强、更灵活
  const getMsgAtPage = (callback) => {
    ws.onmessage = (e) => {
      state.callback(e);
      callback(e);
    };
  };

  // 发送消息
  const onSend = (data) => {
    ws.send(data);
  };

  // 手动关闭socket
  const onClose = () => {
    state.status = 'close';
    ws.send('close');
    state.websocketError = 1000;
    ws.close('close');
  };

  return {
    state,
    init,
    // getMessage,
    onSend,
    onClose,
    getMsgAtPage,
  };
}

const MyWebsocket = Websocket();

export default MyWebsocket;
