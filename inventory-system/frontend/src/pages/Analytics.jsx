import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { useLeadFunnel, useInventoryHealth } from '../hooks/useData';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, PointElement, LineElement, Tooltip, Legend);

export default function Analytics() {
  const { data: funnel = [] } = useLeadFunnel();
  const { data: health } = useInventoryHealth();

  const funnelLabels = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'];
  const funnelCounts = funnelLabels.map((stage) => funnel.find((f) => f._id === stage)?.count || 0);

  const locLabels = (health?.byLocation || []).map((l) => l.locationName || l._id);
  const locUnits = (health?.byLocation || []).map((l) => l.totalUnits);

  const catLabels = (health?.byCategory || []).map((c) => c._id);
  const catCounts = (health?.byCategory || []).map((c) => c.count);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-subtitle">Lead conversion funnel, stock distribution, and catalog breakdown</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ fontSize: 16, marginBottom: 16 }}>Lead Pipeline Funnel</h2>
          <Bar
            data={{
              labels: funnelLabels,
              datasets: [
                {
                  label: 'Leads',
                  data: funnelCounts,
                  backgroundColor: '#3b82f6',
                  borderRadius: 6
                }
              ]
            }}
            options={{
              responsive: true,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
                y: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: '#334155' } }
              }
            }}
          />
        </div>

        <div className="card">
          <h2 style={{ fontSize: 16, marginBottom: 16 }}>Stock Units by Location</h2>
          <Doughnut
            data={{
              labels: locLabels,
              datasets: [
                {
                  data: locUnits,
                  backgroundColor: ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'],
                  borderWidth: 0
                }
              ]
            }}
            options={{
              responsive: true,
              plugins: { legend: { labels: { color: '#f8fafc' } } }
            }}
          />
        </div>

        <div className="card">
          <h2 style={{ fontSize: 16, marginBottom: 16 }}>Catalog by Category</h2>
          <Bar
            data={{
              labels: catLabels,
              datasets: [
                {
                  label: 'Products',
                  data: catCounts,
                  backgroundColor: '#8b5cf6',
                  borderRadius: 6
                }
              ]
            }}
            options={{
              responsive: true,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
                y: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: '#334155' } }
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}

