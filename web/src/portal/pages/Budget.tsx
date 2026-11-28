import PageHeader from '../PageHeader';
import BudgetPanel from '../BudgetPanel';

/** The building's budget for the year: the same for every home. */
export default function Budget() {
  return (
    <div className="rs-page">
      <PageHeader title="Budget" lede="What it costs to run the building this year, and the works planned on it." />
      <BudgetPanel />
    </div>
  );
}
