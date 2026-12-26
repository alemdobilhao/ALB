import {StrictMode, Component, ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { Analytics } from '@vercel/analytics/react';
import { analyticsBeforeSend, initAnalyticsExclusion } from './lib/analytics';
import CookieConsent from './components/CookieConsent';
import './index.css';

class ErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  componentDidCatch(error: unknown) { console.error(error); }
  componentDidMount() {
    // If the first render raced the Supabase sync, recover once data lands
    // instead of keeping the error screen forever.
    window.addEventListener('supabase-sync-completed', this.reset);
  }
  componentWillUnmount() {
    window.removeEventListener('supabase-sync-completed', this.reset);
  }
  reset = () => { if (this.state.failed) this.setState({failed: false}); };
  render() {
    if (this.state.failed) {
      return (
        <main style={{minHeight:'100dvh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:16,padding:32,textAlign:'center',background:'#ffffff',color:'#0a0a0a'}}>
          <strong style={{fontSize:22}}>Além do Bilhão</strong>
          <span style={{color:'#7a5c14'}}>Não foi possível abrir a matéria aqui.</span>
          <a href={window.location.pathname} style={{color:'#0a0a0a',background:'#d4af37',padding:'12px 20px',borderRadius:999,textDecoration:'none',fontWeight:700}}>Tentar novamente</a>
        </main>
      );
    }
    return this.props.children;
  }
}

initAnalyticsExclusion();
const rootEl = document.getElementById('root')!;
createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
      <CookieConsent />
      <Analytics beforeSend={analyticsBeforeSend} />
    </ErrorBoundary>
  </StrictMode>,
);
rootEl.setAttribute('data-booted', '1');
const bootTimer = (window as any).__albBootTimer;
if (bootTimer) clearTimeout(bootTimer);
