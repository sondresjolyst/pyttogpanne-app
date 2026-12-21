import { describe, it, expect } from 'vitest';
import { mailtoHref } from '@/lib/contactLinks';

describe('mailtoHref', () => {
    it.each(['sondre@sjolystinnovation.no', 'first.last+app@sub.example-site.com', 'a_b@x.io'])('links %s', email => {
        expect(mailtoHref(email)).toBe(`mailto:${email}`);
    });

    it.each(['', 'no-at-sign', 'a@b@c.no', 'post @example.no', 'post@example.no?cc=x', 'post&x@example.no', '@example.no', 'post@', 'a,b@example.no', 'post@example.no#x', 'a;b@example.no', 'post@example', 'post@example.n', 'pøst@example.no', 'a%20b@example.no'])(
        'gives no link for %j',
        email => {
            expect(mailtoHref(email)).toBeNull();
        },
    );
});
