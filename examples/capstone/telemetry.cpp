// Эталонное ядро: только данные из stdin. Ни файлов, ни сокетов, ни команд.
#include <algorithm>
#include <charconv>
#include <iomanip>
#include <iostream>
#include <map>
#include <string>
#include <string_view>

struct Reading {
    int id{};
    std::string device;
    int value{};
};

bool number(std::string_view text, int& result) {
    if (text.empty() || text.front() < '0' || text.front() > '9') return false;
    const char* end = text.data() + text.size();
    const auto parsed = std::from_chars(text.data(), end, result);
    return parsed.ec == std::errc{} && parsed.ptr == end;
}

bool parse(std::string_view line, Reading& item) {
    if (!line.empty() && line.back() == '\r') line.remove_suffix(1);
    const auto first = line.find(',');
    if (first == std::string_view::npos || line.front() == '0') return false;
    const auto last = line.find(',', first + 1);
    if (last == std::string_view::npos) return false;
    const auto label = line.substr(first + 1, last - first - 1);
    if (label.empty() || label.size() > 48) return false;
    for (const char c : label) {
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'))) return false;
    }
    item.device = label;
    return number(line.substr(0, first), item.id) && item.id > 0 &&
           number(line.substr(last + 1), item.value) && item.value <= 100;
}

struct Summary {
    int min = 100, max = 0;
    long long sum = 0, count = 0, alerts = 0;
    void add(int value) {
        min = std::min(min, value);
        max = std::max(max, value);
        ++count;
        sum += value;
        if (value > 80) ++alerts;
    }
};

int main(int argc, char** argv) {
    if (argc != 2) return 2;
    const std::string mode = argv[1];
    if (mode != "validate" && mode != "summary") return 2;
    std::map<std::string, Summary> groups;
    std::string line;
    int row = 0;
    while (std::getline(std::cin, line)) {
        if (++row > 10000) return 3;
        Reading item;
        if (!parse(line, item)) {
            if (mode == "summary") return 4; // не скрываем поломку хранилища
            std::cout << "null\n";
        } else if (mode == "validate") {
            // В имени разрешены только латинские буквы.
            std::cout << '[' << item.id << ",\"" << item.device << "\"," << item.value << "]\n";
        } else {
            groups[item.device].add(item.value);
        }
    }
    if (std::cin.bad()) return 5;
    if (mode == "summary") {
        std::cout << '[' << std::setprecision(17);
        bool first = true;
        for (const auto& [device, g] : groups) {
            if (!first) std::cout << ',';
            first = false;
            std::cout << "{\"device\":\"" << device << "\",\"count\":" << g.count
                      << ",\"min\":" << g.min << ",\"max\":" << g.max
                      << ",\"mean\":" << static_cast<double>(g.sum) / g.count
                      << ",\"alerts\":" << g.alerts << '}';
        }
        std::cout << "]\n";
    }
}
