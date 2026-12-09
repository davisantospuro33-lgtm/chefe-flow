import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Botão do CHEFE FLOW: envolve o Button (shadcn) com as variantes
 * monocromáticas do design system. Sem cores de destaque por módulo.
 */
export function FlowButton({ className, ...props }: ButtonProps) {
  return <Button className={cn("font-medium", className)} {...props} />;
}

export type { ButtonProps as FlowButtonProps };
export type FlowButtonHTMLProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children?: ReactNode;
};
