export const instant = false;

import { redirect } from 'next/navigation';

export default async function JoinTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  redirect('/login?invite=' + encodeURIComponent(token));
}
