<script setup lang="ts">
import AlertMessage from '@/components/AlertMessage.vue';
import AppWordmark from '@/components/AppWordmark.vue';
import MenuToggleButton from '@/components/MenuToggleButton.vue';
import NavLink from '@/components/NavLink.vue';
import ShellMenuPanel from '@/layouts/ShellMenuPanel.vue';
import ShellUserMenu from '@/layouts/ShellUserMenu.vue';
import { useShell } from '@/layouts/useShell';

// 案 A: 上部ヘッダー型。上の bar に文字ロゴ・主な navigation・user 名の menu を並べ、その下に画面の見出しと内容を置く。
// 項目が増えても bar に収まるよう、横に並べるのは lg（1024px）以上にし、それより狭い幅では「メニュー」の button から開く。
// 横幅が足りないときは、文字ロゴと項目は縮めず、user 名を省略表示にする（名前が長くても項目に重ならない）。
const { user, navigationItems, settingsItems, menuOpen, loggingOut, logoutFailed, logout } = useShell();
</script>

<template>
    <div class="min-h-dvh bg-canvas">
        <nav class="border-b border-line bg-surface">
            <div class="mx-auto flex h-16 max-w-6xl justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <div class="flex shrink-0">
                    <div class="flex shrink-0 items-center">
                        <RouterLink
                            :to="{ name: 'dashboard' }"
                            class="rounded-field focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg-strong"
                        >
                            <AppWordmark />
                        </RouterLink>
                    </div>

                    <div class="hidden gap-7 lg:-my-px lg:ms-10 lg:flex">
                        <NavLink
                            v-for="item in navigationItems"
                            :key="item.key"
                            :to="{ name: item.name }"
                            :active="item.active"
                            class="whitespace-nowrap"
                        >
                            {{ item.label }}
                        </NavLink>
                    </div>
                </div>

                <div
                    v-if="user"
                    class="hidden min-w-0 lg:flex lg:items-center"
                >
                    <ShellUserMenu
                        class="min-w-0"
                        :user-name="user.name"
                        :items="settingsItems"
                        :logging-out="loggingOut"
                        @logout="logout"
                    />
                </div>

                <div class="-me-2 flex items-center lg:hidden">
                    <MenuToggleButton
                        :open="menuOpen"
                        controls="responsive-navigation"
                        @click="menuOpen = !menuOpen"
                    />
                </div>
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
        </nav>

        <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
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
</template>
