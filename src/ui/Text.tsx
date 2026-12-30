import type { ReactNode } from "react";
import { Text as BaseText } from "@/components/ui/text";
import { cn } from "@/lib/utils";

const TEXT = {
	hero: "text-[92px] leading-[96px] tracking-[-5px] pr-2 font-semibold",
	heroLong: "text-[64px] leading-[96px] tracking-[-3px] pr-1.5 font-semibold",
	heroShort: "text-[56px] leading-[60px] tracking-[-2.5px] pr-1.5 font-semibold",
	title: "text-[30px] leading-[36px] tracking-[-0.9px] font-semibold",
	load: "text-[26px] leading-[32px] tracking-[-0.7px] font-semibold",
	heading: "text-[17px] leading-[24px] tracking-[-0.2px] font-semibold",
	strong: "text-[15px] leading-[22px] font-medium",
	body: "text-[15px] leading-[22px]",
	small: "text-[13px] leading-[18px]",
};
export type TextKind = keyof typeof TEXT;
type TProps = {
	children: ReactNode;
	as?: TextKind;
	soft?: boolean;
	center?: boolean;
	lines?: number;
	/** Looks like a heading, but isn't one to a screen reader. */
	plain?: boolean;
	className?: string;
};
export const T = ({ children, as = "body", soft, center, lines, plain, className }: TProps) => (
	<BaseText
		role={!plain && (as === "heading" || as === "title") ? "heading" : undefined}
		numberOfLines={lines}
		maxFontSizeMultiplier={as.startsWith("hero") || as === "title" || as === "load" ? 1 : 1.3}
		className={cn(TEXT[as], "tabular-nums", soft && "text-muted-foreground", center && "text-center", className)}
	>
		{children}
	</BaseText>
);
