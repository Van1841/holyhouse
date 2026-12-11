const svg = (body) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  torch: svg('<path d="M7 3h10l-1.5 6h-7z"/><path d="M9 9v11a1 1 0 001 1h4a1 1 0 001-1V9"/><path d="M12 12v3"/>'),
  candle: svg('<path d="M12 2c2 2.4 2.8 4 0 6-2.8-2-2-3.6 0-6z"/><path d="M8.5 10h7v11h-7z"/><path d="M8.5 13c1.5 0 1.5 2 2.5 2V10"/>'),
  key: svg('<circle cx="7" cy="12" r="4.2"/><path d="M11 12h11M18 12v4M21.5 12v3"/>'),
  hand: svg('<path d="M8 13V6a1.5 1.5 0 013 0v5V4a1.5 1.5 0 013 0v7V6a1.5 1.5 0 013 0v8c0 4-2.5 7-6 7s-5-2-7-6l-1-2c1-1.4 2.4-1.2 3.3 0L8 15"/>'),
  lungs: svg('<path d="M12 3v9M12 12l-3 2M12 12l3 2"/><path d="M9 8c-3 1-5 6-5 10 0 3 5 2 5 0zM15 8c3 1 5 6 5 10 0 3-5 2-5 0z"/>'),
  book: svg('<path d="M4 4h6a2 2 0 012 2v14a2 2 0 00-2-2H4zM20 4h-6a2 2 0 00-2 2v14a2 2 0 012-2h6z"/>'),
};
