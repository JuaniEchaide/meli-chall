/** Deep link al par en el exchange. Solo Binance está mapeado en el MVP. */
export function deepLink(exchange: string, symbol: string): string | null {
  const pair = symbol.replace("/", "").toUpperCase();
  if (exchange.toLowerCase() === "binance") {
    const base = pair.replace(/(USDT|USDC|BUSD|BTC|ETH)$/, "");
    const quote = pair.slice(base.length);
    return `https://www.binance.com/es/trade/${base}_${quote}?type=spot`;
  }
  return null;
}
