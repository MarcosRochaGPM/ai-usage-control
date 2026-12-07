#include <iostream>
#include <string_view>
#include <winrt/Windows.ApplicationModel.h>
#include <winrt/Windows.Foundation.h>

int main(int argc, char** argv) {
    using winrt::Windows::ApplicationModel::StartupTask;
    using winrt::Windows::ApplicationModel::StartupTaskState;

    const std::string_view command = argc == 2 ? argv[1] : "";
    if (command != "read" && command != "enable" && command != "disable") {
        std::cerr << "Expected read, enable, or disable.\n";
        return 1;
    }

    try {
        winrt::init_apartment();
        // Match the task ID declared in AppxManifest.xml.
        const auto task = StartupTask::GetAsync(L"AIUsageControlStartup").get();
        auto state = task.State();
        if (command == "enable" && state == StartupTaskState::Disabled) {
            state = task.RequestEnableAsync().get();
        } else if (command == "disable" && state == StartupTaskState::Enabled) {
            task.Disable();
            state = task.State();
        }

        // An enforced policy or a choice made in Windows Settings belongs to Windows.
        const bool enabled = state == StartupTaskState::Enabled || state == StartupTaskState::EnabledByPolicy;
        std::cout << (enabled ? "enabled\n" : "disabled\n");
    } catch (const winrt::hresult_error& error) {
        std::cerr << "Could not read or update the Windows startup task. " << winrt::to_string(error.message()) << '\n';
        return 1;
    }
}
