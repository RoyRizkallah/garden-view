import { useState } from 'react';
import type { BankAccount } from '../api';
import { inFours } from './bankWords';

/**
 * The building's bank account, part by part as a transfer form asks for it. What has to be exact
 * has a button that copies it, since nobody should have to type an IBAN.
 */
export default function BankDetails({ account }: { account: BankAccount }) {
  // which part was copied last, and whether the phone let us copy it
  const [copied, setCopied] = useState<{ label: string; done: boolean } | null>(null);

  const parts: { label: string; value: string; copy?: string }[] = [
    { label: 'Account holder', value: account.accountHolder, copy: account.accountHolder },
    { label: 'IBAN', value: inFours(account.iban), copy: account.iban },
    { label: 'SWIFT code', value: account.swift, copy: account.swift },
    { label: 'Account number', value: account.accountNumber, copy: account.accountNumber },
    { label: 'Bank', value: account.bank },
    { label: 'Branch', value: account.branch },
    { label: 'Currency', value: account.currency },
  ];

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied({ label, done: true });
    } catch {
      setCopied({ label, done: false });
    }
  }

  return (
    <>
      <dl className="fc-bank">
        {parts.map((part) => (
          <div key={part.label}>
            <dt>{part.label}</dt>
            <dd>{part.value}</dd>
            {part.copy !== undefined && (
              <dd className="fc-bank-copy">
                <button type="button" className="fc-btn is-plain" aria-label={`Copy the ${part.label}`} onClick={() => copy(part.label, part.copy!)}>
                  {copied?.label === part.label && copied.done ? 'Copied' : 'Copy'}
                </button>
              </dd>
            )}
          </div>
        ))}
      </dl>
      <p className="fc-bank-said" role="status">
        {copied && (copied.done ? `${copied.label} copied.` : `${copied.label} could not be copied. Press and hold it to copy.`)}
      </p>
    </>
  );
}
