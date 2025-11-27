import mqtt from 'mqtt';

const options = {
	clean: true, // 保留回话
	connectTimeout: 4000, // 超时时间
	// 认证信息
	clientId: 'H5_RoadNetTool_' + new Date().getTime(),
	username: 'admin',
	password: 'public',
};

const MqttMap = new Map();

class RobotClientProxy {
	constructor(url) {
		// this.url = 'ws://192.168.60.253:8083/mqtt';
		this.url = url;
		this.client = mqtt.connect(url, options);

		this.client.on('connect', this.onConnect.bind(this));
		this.client.on('reconnect', this.onReconnect.bind(this));
		this.client.on('error', this.onError.bind(this));
	}

	onConnect() {
		console.log(`${this.url}已连接！`);
	}

	onReconnect() {
		console.log(`${this.url} 正在重连...`);
	}

	onError() {
		console.warn(`${this.url} 连接失败！`);
	}
}

function mqttSubscribeCallback(err, message) {
	if (err) {
		// console.warn('订阅失败:', err, message);
	} else {
		// console.log('订阅成功:', message);
	}
}

class MqttSource {
	constructor(url) {
		const mqttConnection = MqttMap.get(url);
		if (!mqttConnection) {
			this.proxy = new RobotClientProxy(url);
			MqttMap.set(url, this.proxy);
		} else {
			this.proxy = mqttConnection;
		}
		this.topicSet = new Set();
		this.proxy.client.on('message', this.messageDecoder.bind(this));
	}

	validateTopic(list) {
		if (list.length > 0) {
			const duplicate = [];
			list.forEach((item) => {
				const flag = this.topicSet.has(`/${item.productId}/${item.deviceId}`);
				if (flag) {
					duplicate.push(`/${item.productId}/${item.deviceId}`);
				}
			});

			if (duplicate.length > 0) {
				const restArr = [];
				const topicArr = Array.from(this.topicSet);
				while (topicArr.length > 0) {
					const pre = topicArr.shift();
					if (duplicate.indexOf(pre) < 0) {
						restArr.push(pre);
						this.unsubscribeTopic(pre);

						this.topicSet.delete(pre);
					}
				}
			} else {
				for (const value of this.topicSet) {
					this.unsubscribeTopic(value);
				}
				this.topicSet.clear();
			}
		}
	}

	subscribeTopic({
		productId,
		deviceId
	}) {
		const topic = `/${productId}/${deviceId}`;
		const connection = this.topicSet.has(topic);
		if (!connection) {
			this.topicSet.add(topic);
			this.onConnect(topic);
		}
	}

	unsubscribeTopic(topic) {
		this.proxy.client.unsubscribe(`${topic}/localization/pose`);
		this.unsubcribeCallback(topic);
	}

	unsubcribeCallback() {}

	onConnect(topic) {
		//location 定位
		this.proxy.client.subscribe(
			`${topic}/localization/pose`, {
				qos: 0,
				rh: 1
			},
			mqttSubscribeCallback,
		);
		// this.proxy.client.subscribe(
		// 	`${topic}/localization/action/init/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );

		// //navigation 导航
		// this.proxy.client.subscribe(
		// 	`${topic}/navigation/stack/action/start/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/navigation/stack/action/stop/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/navigation/stack/action/restart/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );

		// //planning 规划
		// this.proxy.client.subscribe(
		// 	`${topic}/planning/service/plan/response`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/planning/trajectory`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );

		// //control 控制
		// this.proxy.client.subscribe(
		// 	`${topic}/control/vehicle/action/stop/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/control/vehicle/property/stop`,
		// 	{ qos: 2, rh: 1 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/control/manual/action/enable/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/control/manual/property/enable`,
		// 	{ qos: 2, rh: 1 },
		// 	mqttSubscribeCallback,
		// );

		// //task 任务
		// this.proxy.client.subscribe(
		// 	`${topic}/task/procedure/action/pause/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/task/procedure/action/resume/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/task/procedure/action/cancel/reply`,
		// 	{ qos: 2, rh: 0 },
		// 	mqttSubscribeCallback,
		// );

		// //sensor 传感
		// this.proxy.client.subscribe(
		// 	`${topic}/sensor/temperature`,
		// 	{ qos: 0, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/sensor/battery`,
		// 	{ qos: 0, rh: 0 },
		// 	mqttSubscribeCallback,
		// );

		// //perception 感知
		// this.proxy.client.subscribe(
		// 	`${topic}/perception/event/obstacle`,
		// 	{ qos: 2, rh: 1 },
		// 	mqttSubscribeCallback,
		// );

		// //message 消息
		// this.proxy.client.subscribe(
		// 	`${topic}/message/error`,
		// 	{ qos: 2, rh: 1 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/message/error`,
		// 	{ qos: 2, rh: 1 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/message/warn`,
		// 	{ qos: 2, rh: 1 },
		// 	mqttSubscribeCallback,
		// );
		// this.proxy.client.subscribe(
		// 	`${topic}/message/info`,
		// 	{ qos: 0, rh: 0 },
		// 	mqttSubscribeCallback,
		// );
	}

	onClose() {}

	messageDecoder(topic, payload) {
		// const [, productId, deviceId] = topic.split('/');
		const message = payload.toString();
		const data = JSON.parse(message).args;
		this.handleReceiveMessage(topic, data);
	}

	handleReceiveMessage() {}
}

export {
	MqttSource
};