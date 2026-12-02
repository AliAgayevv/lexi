import { ButtonLink, PageTitle } from '../components/ui';

export function NotFound() {
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pt-6 pb-5">
      <PageTitle>Page not found</PageTitle>
      <p className="m-0 text-[15px] text-muted">That page doesn't exist.</p>
      <ButtonLink to="/">Go to Today</ButtonLink>
    </main>
  );
}
