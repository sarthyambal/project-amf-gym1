// Shared fetch helper for all same-origin API calls.
async function apiRequest(url, options = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });

    // Read text once so empty and malformed server responses produce a useful error.
    const text = await res.text();
    if (!text.trim()) throw new Error(`Server sent an empty response (HTTP ${res.status})`);

    let data;
    try {
      data = JSON.parse(text);
    } catch (_parseError) {
      throw new Error('Server sent invalid data');
    }

    if (!res.ok) {
      const error = new Error(data.message || `Request failed (${res.status})`);
      error.status = res.status;
      throw error;
    }
    return data;
  } catch (error) {
    console.error('API request failed:', error);
    throw error;
  }
}
window.apiRequest = apiRequest;
