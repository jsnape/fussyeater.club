import { env } from 'cloudflare:workers';

export interface SendEmailInput {
	to: string;
	subject: string;
	html: string;
	text: string;
}

export interface SendEmailResult {
	provider: 'resend' | 'dev-console';
	delivered: boolean;
	previewNote?: string;
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
	const apiKey = env?.RESEND_API_KEY;
	const from = env?.EMAIL_FROM || 'Fussy Eater Club <hello@fussyeater.club>';

	if (!apiKey) {
		console.info(
			`\n[Fussy Eater Dev Email]\nTo: ${input.to}\nFrom: ${from}\nSubject: ${input.subject}\n---\n${input.text}\n---`
		);
		return {
			provider: 'dev-console',
			delivered: true,
			previewNote: 'RESEND_API_KEY is not configured yet — email printed to server console.'
		};
	}

	const response = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${apiKey}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			from,
			to: [input.to],
			subject: input.subject,
			html: input.html,
			text: input.text
		})
	});

	if (!response.ok) {
		const errText = await response.text().catch(() => 'Unknown Resend error');
		console.error('Resend API failure:', response.status, errText);
		return {
			provider: 'resend',
			delivered: false
		};
	}

	return {
		provider: 'resend',
		delivered: true
	};
}

export function getAppUrl(fallbackOrigin?: string): string {
	return (env?.APP_URL || fallbackOrigin || 'http://localhost:5173').replace(/\/$/, '');
}
