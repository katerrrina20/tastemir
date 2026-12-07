// Адрес API.
// Пока вы разрабатываете (ng serve на порту 4200) - обращаемся к Django на 127.0.0.1:8000.
// На сервере сайт и API живут на одном адресе, поэтому достаточно '/api'.
const isDevServer = typeof location !== 'undefined' && location.port === '4200';

export const API_URL = isDevServer ? 'http://127.0.0.1:8000/api' : '/api';
