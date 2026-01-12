/**
 * ReiJS Core Definitions
 */

export function useCssState<T>(initialValue: T): [T, (value: T) => void] {
    return [initialValue, () => { }];
}

export namespace Rei {
    export function createElement(tag: any, props: any, ...children: any[]) {
        return { tag, props, children };
    }
    export const Fragment = "Fragment";
}

// JSX globals
declare global {
    namespace JSX {
        interface IntrinsicElements {
            [elemName: string]: any;
        }
        interface Element {
            tag: any;
            props: any;
            children?: any[];
        }
    }
}
