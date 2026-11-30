import PageHeader from '../PageHeader';
import WorksShowcase from '../WorksShowcase';

/**
 * Works: what has been done on the building this year, before and after. Works that are planned
 * or underway are not shown to residents (Roy, 30 November 2026).
 */
export default function ProjectsPage() {
  return (
    <div className="rs-page">
      <PageHeader title="Works on the building" lede="What has been done this year, before and after." />
      <WorksShowcase />
    </div>
  );
}
