/**
 * ReiJS Core Definitions (VNode Architecture)
 */

/**
 * コンパイラが解析中に状態を収集するためのインターフェース
 */
export interface CssState {
  /** 状態を一意に識別するためのID */
  id: string;
  /** 初期状態（trueの場合、チェックボックスに初期状態でcheckedが付与される） */
  initialValue: boolean;
}

/**
 * 状態を追跡・管理するためのグローバル・レジストリ
 * コンパイルプロセス中に出現したすべての `useCssState` を記録します。
 */
class StateRegistry {
  private states: CssState[] = [];
  private count = 0;

  /**
   * 新しい状態をレジストリに登録し、一意のIDを発行します。
   * @param initialValue - 状態の初期値
   * @returns 生成された一意のID（HTML要素のid属性に使用される）
   */
  register(initialValue: boolean): string {
    const id = `rei-state-${++this.count}-${Math.random().toString(36).substring(2, 7)}`;
    this.states.push({ id, initialValue });
    return id;
  }

  /**
   * 現在登録されているすべての状態のリストを取得します。
   * @returns 登録済み状態オブジェクトの配列
   */
  getStates() {
    return this.states;
  }

  /**
   * レジストリの状態を完全にリセットします。
   * 新しいソースファイルのコンパイルを開始する前に実行する必要があります。
   */
  clear() {
    this.states = [];
    this.count = 0;
  }
}

/**
 * 状態管理のためのグローバルレジストリインスタンス
 */
export const registry = new StateRegistry();

/**
 * 状態への参照を表す特別なオブジェクト型
 * CSSの隣接セレクタロジックを構築する際の識別子として機能します。
 */
export interface StateRef {
  /** 内部的な型識別子 */
  __type: "StateRef";
  /** 紐付いているHTML要素（チェックボックス）のID */
  id: string;
}

/**
 * 状態値を更新（トグル）するためのセッター型
 * コンパイル時にlabel要素のfor属性へ変換され、JSなしでの状態変更を可能にします。
 */
export interface StateSetter {
  /** 内部的な型識別子 */
  __type: "StateSetter";
  /** 紐付いているHTML要素（チェックボックス）のID */
  id: string;
}

/**
 * ReactのuseState風の構文で、CSS駆動の状態を定義するフック
 * @param initialValue - 状態の初期値（trueならON、falseならOFF）
 * @returns [状態の参照, 状態のセッター] のペアを返します。
 * @example const [show, setShow] = useCssState(false);
 */
export function useCssState(initialValue: boolean): [StateRef, StateSetter] {
  const id = registry.register(initialValue);
  return [
    { __type: "StateRef", id },
    { __type: "StateSetter", id }
  ];
}

/**
 * ReiJS仮想ノード（VNode）の属性を表す型定義
 */
export type Props = Record<string, unknown>;

/**
 * ReiJSにおける仮想ノードの基本構造
 */
export interface VNode {
  /** HTMLタグ名またはコンポーネント関数 */
  tag: string | ((props: Props) => VNode);
  /** 要素の属性 */
  props: Props;
  /** 子要素のリスト */
  children: (VNode | string | number | boolean | null | undefined)[];
}

/**
 * ReiJS独自のJSXランタイム実装
 */
export const Rei = {
  /**
   * JSX要素を仮想ノード（VNode）へと変換するファクトリ関数
   * @param tag - HTMLタグ名（string）またはコンポーネント関数
   * @param props - 要素の属性オブジェクト
   * @param children - 子要素（配列または単一の要素）
   * @returns タグ、属性、子要素を保持するプレーンなオブジェクト
   */
  createElement(
    tag: string | ((props: Props) => VNode),
    props: Props | null,
    ...children: (VNode | string | string[])[]
  ): VNode {
    const flatChildren = children.flat().filter(id => id !== null && id !== undefined);
    
    // コンポーネント（関数）の場合は、propsとchildrenを渡して即座に実行する
    if (typeof tag === "function") {
      return tag({ ...(props || {}), children: flatChildren });
    }
    
    return {
      tag,
      props: props || {},
      children: flatChildren as (VNode | string)[],
    };
  },
  
  /** JSXフラグメントを表現するための識別子 */
  Fragment: "Fragment" as const,
};

// JSX型定義のグローバル拡張
declare global {
  namespace JSX {
    /** 組み込みのHTML要素に対する型安全な定義 */
    interface IntrinsicElements {
      [elemName: string]: Record<string, unknown>;
    }
    /** JSX式が評価された後の戻り値の型 */
    interface Element extends VNode {}
  }
}
