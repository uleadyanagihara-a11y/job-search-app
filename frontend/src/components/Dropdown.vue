<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useId, useTemplateRef } from 'vue';

// 開閉する menu。trigger slot には button を 1 つ渡し、slot の `open`・`contentId` を
// その button の `aria-expanded`・`aria-controls` に付ける（開閉の状態を支援技術に伝えるため）。
// 項目は content slot に DropdownLink で渡す。
// direction: up は button の上に開く（画面の下端に置く button 用）。width: full は button と同じ幅にする。
const props = withDefaults(
    defineProps<{
        align?: 'left' | 'right' | 'top';
        direction?: 'down' | 'up';
        width?: '48' | 'full';
    }>(),
    { align: 'right', direction: 'down', width: '48' },
);

const open = ref(false);
const contentId = useId();
const trigger = useTemplateRef<HTMLElement>('trigger');

function closeOnEscape(event: KeyboardEvent): void {
    if (open.value && event.key === 'Escape') {
        open.value = false;
        // 閉じた menu の中に focus を残さず、開いた button へ戻す。
        trigger.value?.querySelector<HTMLElement>('button, a[href]')?.focus();
    }
}

onMounted(() => document.addEventListener('keydown', closeOnEscape));
onUnmounted(() => document.removeEventListener('keydown', closeOnEscape));

const widthClass = computed(() => ({ 48: 'w-48', full: 'w-full' })[props.width]);

// 開く向きごとの位置と、開く動きの起点（class 名は Tailwind が拾えるよう、組み立てずに書く）。
const PLACEMENT = {
    down: {
        position: 'mt-2',
        left: 'ltr:origin-top-left rtl:origin-top-right inset-s-0',
        right: 'ltr:origin-top-right rtl:origin-top-left inset-e-0',
        top: 'origin-top',
    },
    up: {
        position: 'bottom-full mb-2',
        left: 'ltr:origin-bottom-left rtl:origin-bottom-right inset-s-0',
        right: 'ltr:origin-bottom-right rtl:origin-bottom-left inset-e-0',
        top: 'origin-bottom',
    },
} as const;

const placementClasses = computed(() => {
    const placement = PLACEMENT[props.direction];

    return [placement.position, placement[props.align]];
});
</script>

<template>
    <div class="relative">
        <div
            ref="trigger"
            @click="open = !open"
        >
            <slot
                name="trigger"
                :open="open"
                :content-id="contentId"
            />
        </div>

        <!-- Full Screen Dropdown Overlay -->
        <div
            v-show="open"
            data-dropdown-overlay
            class="fixed inset-0 z-40"
            @click="open = false"
        />

        <Transition
            enter-active-class="transition ease-out duration-200"
            enter-from-class="opacity-0 scale-95"
            enter-to-class="opacity-100 scale-100"
            leave-active-class="transition ease-in duration-75"
            leave-from-class="opacity-100 scale-100"
            leave-to-class="opacity-0 scale-95"
        >
            <div
                v-show="open"
                :id="contentId"
                data-dropdown-content
                class="absolute z-50 rounded-box border border-line bg-surface shadow-sm"
                :class="[widthClass, placementClasses]"
                @click="open = false"
            >
                <!--
                    daisyUI の menu は ul > li > (a | button) の構造に見た目を当てる。項目（DropdownLink）が li を出す。
                    今いる画面の項目（aria-current）と押している間の色は、menu の既定（theme の neutral = 黒）ではなく、
                    responsive menu の選択中と同じ色にする。
                -->
                <ul class="menu w-full [--menu-active-bg:var(--color-primary-50)] [--menu-active-fg:var(--color-primary-700)]">
                    <slot name="content" />
                </ul>
            </div>
        </Transition>
    </div>
</template>
