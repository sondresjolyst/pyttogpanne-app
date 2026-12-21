/** The mailto: href for an address made only of the usual characters, or null so the address shows as text. */
export function mailtoHref(email: string): string | null {
    return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email) ? `mailto:${email}` : null;
}
