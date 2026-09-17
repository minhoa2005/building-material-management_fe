import { HttpResponse, http, type HttpHandler } from 'msw';
import { handlers as orderHandlers } from '../../../mocks/handlers';

export const handlers: HttpHandler[] = [
  ...orderHandlers,
  http.post('http://localhost:8080/api/v1/notifications/new-cases', () =>
    HttpResponse.json({ result: { items: [], totalCount: 0, unreadCount: 0 } }),
  ),
  http.post('http://localhost:8080/api/v1/notifications/messages', () =>
    HttpResponse.json({ result: { items: [], totalCount: 0, unreadCount: 0 } }),
  ),
];
