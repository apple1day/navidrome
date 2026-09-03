package metadata

import (
	"github.com/navidrome/navidrome/conf"
	. "github.com/onsi/ginkgo/v2"
	. "github.com/onsi/gomega"
)

var _ = Describe("Mojibake metadata repair", func() {
	BeforeEach(func() { conf.Server.MetadataRepair.Enabled = true })
	AfterEach(func() { conf.Server.MetadataRepair.Enabled = false })

	It("repairs GBK bytes that were displayed as Latin-1", func() {
		Expect(repairMojibake("ÖÜ½ÜÂ×")).To(Equal("周杰伦"))
	})

	It("preserves normal Unicode metadata", func() {
		Expect(repairMojibake("爱的飞行日记")).To(Equal("爱的飞行日记"))
	})
})
