import { Component } from 'react';

/** Shows a way back instead of a blank page when something breaks. */
export default class Crash extends Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() {
    if (!this.state.broken) return this.props.children;
    return <div role="alert" style={{ minHeight: '80vh', display: 'grid', placeContent: 'center', gap: 14, textAlign: 'center', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h2>Something went wrong</h2><p>Reload the page to continue.</p>
      <button style={{ padding: '12px 22px', borderRadius: 10, border: 0, background: '#1D5C45', color: '#fff', fontSize: 16 }} onClick={() => location.reload()}>Reload</button></div>;
  }
}
