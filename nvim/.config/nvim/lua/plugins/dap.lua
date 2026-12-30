return {
    {
        "mfussenegger/nvim-dap",
        dependencies = {
            "theHamsta/nvim-dap-virtual-text",
            "nvim-lua/plenary.nvim",
        },
        opts = function(_, opts)
            local dap = require("dap")

            if not dap.adapters["coreclr"] then
                local adapter = {
                    type = "executable",
                    command = vim.fn.exepath("netcoredbg"),
                    args = { "--interpreter=vscode" },
                    -- console = "internalConsole",
                }
                -- fix from here: https://github.com/jay-babu/mason-nvim-dap.nvim/issues/132
                if vim.fn.has("win32") == 1 then
                    adapter.options = {
                        detached = false,
                    }
                end
                dap.adapters["coreclr"] = adapter
            end

            dap.adapters["netcoredbg"] = dap.adapters["coreclr"]

            -- local debugger_conf = dap.configurations["cs"] or {}
            --
            -- vim.list_extend(debugger_conf, {
            --     {
            --         type = "easy-dotnet",
            --         name = "easy-dotnet-godot",
            --         request = "attach",
            --         select_project = require("config/godot").prepare_debugger,
            --     },
            -- })
            --
            -- dap.configurations["cs"] = debugger_conf

            return opts
        end,
        keys = {
            { "<leader>d", "", desc = "+debug", mode = { "n", "v" } },
            {
                "<leader>dB",
                function()
                    require("dap").set_breakpoint(vim.fn.input("Breakpoint condition: "))
                end,
                desc = "Breakpoint Condition",
            },
            {
                "<leader>db",
                function()
                    require("dap").toggle_breakpoint()
                end,
                desc = "Toggle Breakpoint",
            },
            {
                "<leader>dc",
                function()
                    require("dap").continue()
                end,
                desc = "Continue",
            },
            {
                "<leader>dC",
                function()
                    require("dap").run_to_cursor()
                end,
                desc = "Run to Cursor",
            },
            {
                "<leader>dj",
                function()
                    require("dap").step_into()
                end,
                desc = "Step Into",
            },
            {
                "<leader>dk",
                function()
                    require("dap").step_out()
                end,
                desc = "Step Out",
            },
            {
                "<leader>dl",
                function()
                    require("dap").step_over()
                end,
                desc = "Step Over",
            },
            {
                "<leader>dp",
                function()
                    require("dap").pause()
                end,
                desc = "Pause",
            },
            {
                "<leader>dr",
                function()
                    require("dap").repl.toggle()
                end,
                desc = "Toggle REPL",
            },
            {
                "<leader>ds",
                function()
                    require("dap").session()
                end,
                desc = "Session",
            },
            {
                "<leader>dt",
                function()
                    require("dap").terminate()
                end,
                desc = "Terminate",
            },
        },
        config = function()
            local dap = require("dap")

            require("nvim-dap-virtual-text").setup({})
            vim.g.dap_virtual_text = true

            vim.api.nvim_set_hl(0, "DapBreakpoint", { link = "DiagnosticVirtualTextError" })
            vim.api.nvim_set_hl(0, "DapBreakpointCondition", { link = "DiagnosticVirtualTextError" })
            vim.api.nvim_set_hl(0, "DapLogPoint", { link = "DiagnosticVirtualTextInfo" })
            vim.api.nvim_set_hl(0, "DapStopped", { link = "DiagnosticVirtualTextError" })
            vim.api.nvim_set_hl(0, "DapBreakpointRejected", { link = "DiagnosticVirtualTextWarning" })

            vim.fn.sign_define("DapBreakpoint", { text = "●", texthl = "DapBreakpoint", linehl = "", numhl = "" })
            vim.fn.sign_define(
                "DapBreakpointCondition",
                { text = "◆", texthl = "DapBreakpointCondition", linehl = "", numhl = "" }
            )
            vim.fn.sign_define("DapLogPoint", { text = "◆", texthl = "DapLogPoint", linehl = "", numhl = "" })
            vim.fn.sign_define(
                "DapStopped",
                { text = "→", texthl = "DapStopped", linehl = "DapStopped", numhl = "DapStopped" }
            )
            vim.fn.sign_define(
                "DapBreakpointRejected",
                { text = "●", texthl = "DapBreakpointRejected", linehl = "", numhl = "" }
            )

            require("easy-dotnet.netcoredbg").register_dap_variables_viewer()
        end,
    },
    {
        "igorlfs/nvim-dap-view",
        lazy = false,
        -- version = "1.*",
        keys = {
            {
                "<leader>md",
                function()
                    require("dap-view").toggle()
                end,
                desc = "DapView",
            },
            {
                "T",
                function()
                    require("dap-view").hover()
                end,
                desc = "Dap Eval",
            },
        },
        ---@module 'dap-view'
        ---@type dapview.Config
        opts = {
            auto_toggle = true,
        },
    },
    -- {
    --     "rcarriga/nvim-dap-ui",
    --     dependencies = {
    --         "mfussenegger/nvim-dap",
    --         "nvim-neotest/nvim-nio",
    --     },
    --     opts = {
    --         layouts = {
    --             {
    --                 elements = {
    --                     {
    --                         id = "scopes",
    --                         size = 0.4,
    --                     },
    --                     {
    --                         id = "breakpoints",
    --                         size = 0.2,
    --                     },
    --                     {
    --                         id = "stacks",
    --                         size = 0.2,
    --                     },
    --                     {
    --                         id = "console",
    --                         size = 0.2,
    --                     },
    --                 },
    --                 position = "left",
    --                 size = 80,
    --             },
    --             {
    --                 elements = {
    --                     {
    --                         id = "repl",
    --                         size = 0.5,
    --                     },
    --                     {
    --                         id = "watches",
    --                         size = 0.5,
    --                     },
    --                 },
    --                 position = "bottom",
    --                 size = 25,
    --             },
    --         },
    --     },
    --     keys = {
    --         {
    --             "<leader>md",
    --             function()
    --                 require("dapui").toggle()
    --             end,
    --             desc = "DapUI",
    --         },
    --         {
    --             "T",
    --             function()
    --                 require("dapui").eval()
    --             end,
    --             desc = "Eval",
    --         },
    --         {
    --             "<leader>dw",
    --             function()
    --                 require("dap.ui.widgets").hover()
    --             end,
    --             desc = "Widgets",
    --         },
    --     },
    --     config = function(_, opts)
    --         local dap, dapui = require("dap"), require("dapui")
    --
    --         dapui.setup(opts)
    --
    --         dap.listeners.before.attach.dapui_config = function()
    --             dapui.open()
    --         end
    --         dap.listeners.before.launch.dapui_config = function()
    --             dapui.open()
    --         end
    --         dap.listeners.before.event_terminated.dapui_config = function()
    --             dapui.close()
    --         end
    --         dap.listeners.before.event_exited.dapui_config = function()
    --             dapui.close()
    --         end
    --     end,
    -- },
}
