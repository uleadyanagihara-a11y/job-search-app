<script setup lang="ts">
import AlertMessage from '@/components/AlertMessage.vue';
import AppWordmark from '@/components/AppWordmark.vue';
import MenuToggleButton from '@/components/MenuToggleButton.vue';
import SideNavLink from '@/components/SideNavLink.vue';
import ShellMenuPanel from '@/layouts/ShellMenuPanel.vue';
import ShellUserMenu from '@/layouts/ShellUserMenu.vue';
import { useShell } from '@/layouts/useShell';

// 案 B: サイドバー型。lg（1024px）以上では画面の左に文字ロゴ・主な navigation（縦）・user 名の menu を固定し、右に内容を置く。
// それより狭い幅では上の bar（「メニュー」の button と文字ロゴ）だけにし、navigation は button から開く。
const { user, navigationItems, settingsItems, menuOpen, loggingOut, logoutFailed, logout } = useShell();
</script>

<template>
    <div class="min-h-dvh bg-canvas lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <!-- z-30: user 名の menu を開いている間、menu の外を覆う面（Dropdown の overlay）が内容の上に来るようにする -->
        <nav class="relative z-30 border-line bg-surface max-lg:border-b lg:border-e">
            <div class="lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
                <div class="flex h-16 shrink-0 items-center gap-1 px-2 lg:px-5">
                    <MenuToggleButton
                        class="lg:hidden"
                        :open="menuOpen"
                        controls="responsive-navigation"
                        @click="menuOpen = !menuOpen"
                    />

                    <RouterLink
                        :to="{ name: 'dashboard' }"
                        class="rounded-field focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg-strong"
                    >
                        <AppWordmark />
                    </RouterLink>
                </div>

                <!-- 開閉は v-show（閉じているときは display: none）。lg 以上では常に隠す -->
                <ShellMenuPanel
                    v-show="menuOpen"
                    id="responsive-navigation"
                    class="lg:hidden"
                    :items="navigationItems"
                    :settings-items="settingsItems"
                    :user="user"
                    :logging-out="loggingOut"
                    @logout="logout"
                />

                <!-- 選択中の色は、menu の既定（theme の neutral = 黒）ではなく、携帯の menu の選択中と同じ色にする -->
                <ul class="menu hidden w-full flex-1 flex-nowrap gap-1 overflow-y-auto px-3 py-2 [--menu-active-bg:var(--color-primary-50)] [--menu-active-fg:var(--color-primary-700)] lg:flex">
                    <SideNavLink
                        v-for="item in navigationItems"
                        :key="item.key"
                        :to="{ name: item.name }"
                        :active="item.active"
                    >
                        {{ item.label }}
                    </SideNavLink>
                </ul>

                <div
                    v-if="user"
                    class="hidden shrink-0 border-t border-line p-3 lg:block"
                >
                    <ShellUserMenu
                        placement="above"
                        :user-name="user.name"
                        :items="settingsItems"
                        :logging-out="loggingOut"
                        @logout="logout"
                    />
                </div>
            </div>
        </nav>

        <div class="min-w-0">
            <div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
                <AlertMessage
                    v-if="logoutFailed"
                    class="mb-6"
                >
                    ログアウトできませんでした。時間をおいて再度お試しください。
                </AlertMessage>

                <header
                    v-if="$slots.header"
                    class="mb-6"
                >
                    <slot name="header" />
                </header>

                <main>
                    <slot />
                </main>
            </div>
        </div>
    </div>
</template>
