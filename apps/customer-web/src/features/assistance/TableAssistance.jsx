import React, { useRef, useState } from 'react';
import { ApiError, customerApi } from '../../services/customer-api.mjs';

export default function TableAssistance({ token }) {
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function request(reason) {
    if (active.current) return;
    active.current = true;
    setPending(true);
    setFeedback(null);
    try {
      const result = await customerApi.requestAssistance(token, reason);
      const duplicate = result.duplicate || result.request?.duplicate;
      setFeedback({ message: duplicate ? 'Staff already have this request.' :
        reason === 'bill' ? 'Bill requested. A staff member will come to your table.' :
          'Staff notified. A staff member will come to your table.' });
    } catch (err) {
      const duplicate = err instanceof ApiError && err.status === 409;
      setFeedback({
        error: !duplicate,
        message: duplicate ? 'Staff already have this request.' : err.message || 'Could not reach staff. Try again.',
      });
    } finally {
      active.current = false;
      setPending(false);
    }
  }

  return (
    <div className="assistance">
      <div className="assistance-buttons">
        <button type="button" disabled={pending} onClick={() => request('assistance')}>Call staff</button>
        <button type="button" disabled={pending} onClick={() => request('bill')}>Request bill</button>
      </div>
      {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
    </div>
  );
}
