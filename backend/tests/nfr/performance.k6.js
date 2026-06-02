import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const taskApiDuration = new Trend('task_api_duration');

export const options = {
  stages: [
    { duration: '30s', target: 5 },   // 热身
    { duration: '1m', target: 20 },    // 爬坡
    { duration: '2m', target: 20 },    // 稳定负载
    { duration: '30s', target: 50 },   // 压力尖峰
    { duration: '1m', target: 50 },    // 峰值保持
    { duration: '30s', target: 0 },    // 降载
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'],  // 95% 请求 <3s
    http_req_failed: ['rate<0.01'],    // 失败率 <1%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

export default function () {
  group('Health Check', () => {
    const r = http.get(`${BASE_URL}/health`);
    check(r, {
      'health status 200': (res) => res.status === 200,
    });
  });

  group('Task List', () => {
    const r = http.get(`${BASE_URL}/api/tasks`);
    check(r, {
      'tasks status 200': (res) => res.status === 200,
    });
    taskApiDuration.add(r.timings.duration);
    errorRate.add(r.status !== 200);
  });

  group('Config Options', () => {
    const r = http.get(`${BASE_URL}/api/config/options`);
    check(r, {
      'config status 200': (res) => res.status === 200,
    });
  });

  group('Queue Status', () => {
    const r = http.get(`${BASE_URL}/api/queue/status`);
    check(r, {
      'queue status 200': (res) => res.status === 200,
    });
  });

  sleep(1);
}
