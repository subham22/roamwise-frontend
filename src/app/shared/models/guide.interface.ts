export interface GuideDetail {
	slug: string;
	title: string;
	destination: string;
	metaDescription: string;
	heroImageUrl: string;
	days: GuideDayResponse[];
	updatedAt?: string,
	createdAt?: string,
	travelInfo?: GuideTravelInfo | null,
	related?: GuideSummary[]
}

export interface GuideTravelInfo {
	overview: string;
	bestTimeToVisit: string;
	howToReach: string;
	gettingAround: string;
	budget: string;
	tips?: string[];
	faqs?: { question: string; answer: string }[];
	whereToStay?: string | null;
	foodToTry?: string[] | null;
	places?: { name: string; about: string }[] | null;
}

export interface GuideDayResponse {
	dayNo: number | null;
	dayLabel: string;
	activities: GuideActivityResponse[];
}

export interface GuideActivityResponse {
	name: string;
	startTime: string | null;
	endTime: string | null;
	notes: string;
	sequence: number | null;
	isHiddenGem: boolean | null;
	reviewSnippet: string;
	latitude: number | null;
	longitude: number | null;
	photoReference: string;
}

export interface GuideSummary {
	slug: string;
	title: string;
	destination: string;
	metaDescription: string;
	heroImageUrl: string;
}