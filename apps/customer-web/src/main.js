import React from 'react';
import ReactDOM from 'react-dom/client';

const App = () =>
  React.createElement(
    'main',
    null,
    React.createElement('h1', null, 'Restaurant QR Ordering'),
    React.createElement('p', null, 'Customer ordering experience')
  );

ReactDOM.createRoot(document.getElementById('root')).render(
  React.createElement(React.StrictMode, null, React.createElement(App))
);
