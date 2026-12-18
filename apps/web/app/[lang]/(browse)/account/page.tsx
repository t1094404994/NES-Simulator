'use client';

import { Button, Heading, Text, TextField } from '@radix-ui/themes';
import { useEffect, useState } from 'react';
import { useI18n } from '@/app/providers';
import { currentPlayer, loginPlayer, logoutPlayer, pullFavorites, pushFavorites, readFavorites, registerPlayer, writeFavorites } from '@/lib/player';

export default function AccountPage() {
  const { m } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedIn, setSignedIn] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void currentPlayer().then((user) => setSignedIn(user?.email ?? ''));
  }, []);

  async function submit(event: { preventDefault(): void }, mode: 'login' | 'register') {
    event.preventDefault();
    setError('');
    try {
      if (mode === 'register') await registerPlayer(email, password);
      else await loginPlayer(email, password);
      const user = await currentPlayer();
      setSignedIn(user?.email ?? email);
      const remote = await pullFavorites();
      const local = readFavorites(window.localStorage);
      const merged = [...new Set([...(remote ?? []), ...local])];
      writeFavorites(window.localStorage, merged);
      await pushFavorites(merged);
    } catch {
      setError(m.stateFailed);
    }
  }

  return (
    <main className="page-shell legal-page">
      <Heading size="8" as="h1">{m.account}</Heading>
      <Text as="p">{m.accountLead}</Text>
      {signedIn ? (
        <>
          <Text>{m.signedIn}: {signedIn}</Text>
          <Button onClick={() => { void logoutPlayer().then(() => setSignedIn('')); }}>{m.logout}</Button>
        </>
      ) : (
        <form className="legal-page" onSubmit={(event) => void submit(event, 'login')}>
          {error ? <Text color="red">{error}</Text> : null}
          <label>
            {m.email}
            <TextField.Root value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
          </label>
          <label>
            {m.password}
            <TextField.Root value={password} onChange={(event) => setPassword(event.target.value)} type="password" required minLength={8} />
          </label>
          <div className="hero-actions">
            <Button type="submit">{m.login}</Button>
            <Button type="button" variant="soft" onClick={(event) => void submit(event, 'register')}>{m.register}</Button>
          </div>
        </form>
      )}
    </main>
  );
}
