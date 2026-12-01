import { TonConnectUIProvider } from '@tonconnect/ui-react';
import { Routes, Route } from 'react-router-dom';
import { APP_STAGE } from '@/config/env';
import Layout from '@/components/Layout';
import ParticipantPage from '@/pages/ParticipantPage';
import BoardPage from '@/pages/BoardPage';
import AdminPage from '@/pages/AdminPage';

const manifestUrl = import.meta.env.VITE_TONCONNECT_MANIFEST_URL || '/api/tonconnect-manifest';

export default function App() {
  return (
    <TonConnectUIProvider manifestUrl={manifestUrl} analyticsUrl="">
      <Routes>
        <Route
          path="/"
          element={
            <Layout stage={APP_STAGE}>
              <ParticipantPage />
            </Layout>
          }
        />
        <Route
          path="/board"
          element={
            <Layout stage={APP_STAGE}>
              <BoardPage />
            </Layout>
          }
        />
        <Route
          path="/admin"
          element={
            <Layout stage={APP_STAGE}>
              <AdminPage />
            </Layout>
          }
        />
      </Routes>
    </TonConnectUIProvider>
  );
}
